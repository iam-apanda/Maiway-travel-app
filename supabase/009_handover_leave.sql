-- Hand a trip over to another member, leave a trip, and tell people when the owner deletes their photos.
-- Run in Supabase > SQL Editor after 008_task_assignee.sql. Safe to run more than once.
--
-- A trip always has exactly one owner: the owner must hand it over before leaving, or delete the trip.

begin;

/* ---------- handing over ---------- */

-- Owner: make another member with an account the owner. Takes effect at once.
-- The previous owner stays in the trip and may still edit.
create or replace function public.transfer_trip(p_trip uuid, p_member uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_to public.trip_members;
  v_from text;
begin
  -- Locked first, here and below, so handing over, leaving and removing never overlap.
  perform 1 from public.trips where id = p_trip for update;
  if not public.is_trip_owner(p_trip) then raise exception 'Chỉ chủ chuyến mới trao quyền được.'; end if;
  select * into v_to from public.trip_members where id = p_member and trip_id = p_trip for update;
  if not found or v_to.user_id is null then
    raise exception 'Chỉ trao quyền được cho người đang dùng chuyến này bằng tài khoản của họ.';
  end if;
  if v_to.user_id = v_uid then raise exception 'Bạn đang là chủ chuyến rồi.'; end if;

  update public.trip_members set can_edit = true, edit_requested_at = null
    where trip_id = p_trip and user_id = v_uid returning name into v_from;
  if not found then raise exception 'Bạn chưa có tên trong danh sách thành viên. Hãy tạo link mời để thêm tên của bạn trước.'; end if;
  update public.trip_members set can_edit = false, edit_requested_at = null where id = p_member;
  update public.trips set owner_id = v_to.user_id where id = p_trip;

  -- The new owner decides who else comes in; requests already waiting pass to them.
  delete from public.trip_invites where trip_id = p_trip;

  insert into public.notices (user_id, trip_id, trip_name, kind, actor)
  select v_to.user_id, t.id, coalesce(nullif(t.destination, ''), t.name), 'owner_received', v_from
    from public.trips t where t.id = p_trip;
end;
$$;

/* ---------- leaving and being removed ---------- */

-- Takes a person's account off a trip. Their name stays when expenses use it, so nobody's balance
-- changes, and so do their photos. Only for the two functions below, which check who is asking.
create or replace function public.detach_trip_account(p_member uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_m public.trip_members;
begin
  select * into v_m from public.trip_members where id = p_member for update;
  delete from public.packing_items where trip_id = v_m.trip_id and owner_id = v_m.user_id;
  -- Earlier news about this trip, including tasks to do, no longer concerns them.
  delete from public.notices where trip_id = v_m.trip_id and user_id = v_m.user_id;
  if exists (
    select 1 from public.expenses e
    where e.trip_id = v_m.trip_id and (e.paid_by = p_member or p_member = any (e.split_among))
  ) then
    update public.trip_members set user_id = null, can_edit = false, edit_requested_at = null where id = p_member;
  else
    delete from public.trip_members where id = p_member;
  end if;
end;
$$;

-- Member: leave the trip.
create or replace function public.leave_trip(p_trip uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_m public.trip_members;
begin
  perform 1 from public.trips where id = p_trip for update;
  if public.is_trip_owner(p_trip) then
    raise exception 'Bạn đang là chủ chuyến. Hãy trao quyền chủ chuyến cho người khác trước khi rời.';
  end if;
  select * into v_m from public.trip_members where trip_id = p_trip and user_id = auth.uid();
  if not found then raise exception 'Bạn không còn ở trong chuyến này.'; end if;

  perform public.detach_trip_account(v_m.id);
  insert into public.notices (user_id, trip_id, trip_name, kind, actor)
  select t.owner_id, t.id, coalesce(nullif(t.destination, ''), t.name), 'member_left', v_m.name
    from public.trips t where t.id = p_trip;
end;
$$;

-- Owner: remove someone who has joined (first written in 007).
create or replace function public.remove_trip_account(p_member uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_m public.trip_members;
begin
  perform 1 from public.trips where id = (select m.trip_id from public.trip_members m where m.id = p_member) for update;
  select * into v_m from public.trip_members where id = p_member;
  if not found or not public.is_trip_owner(v_m.trip_id) then
    raise exception 'Chỉ chủ chuyến mới xoá được thành viên.';
  end if;
  if v_m.user_id is null or v_m.user_id = auth.uid() then raise exception 'Không xoá được người này.'; end if;

  perform public.detach_trip_account(p_member);
  perform public.notify_member(v_m.user_id, v_m.trip_id, 'removed');
end;
$$;

/* ---------- photos ---------- */

-- Tells the person who added a photo that the trip's owner deleted it. One notice per trip,
-- "detail" counts the photos. Deleting a whole trip finds no trip here, so it tells nobody.
create or replace function public.photo_deleted()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or old.uploaded_by = auth.uid()
    or not exists (select 1 from public.trip_members m where m.trip_id = old.trip_id and m.user_id = old.uploaded_by)
  then
    return null;
  end if;
  update public.notices set detail = (detail::int + 1)::text, created_at = now()
    where user_id = old.uploaded_by and trip_id = old.trip_id and kind = 'photo_deleted';
  if not found then
    insert into public.notices (user_id, trip_id, trip_name, kind, detail)
    select old.uploaded_by, t.id, coalesce(nullif(t.destination, ''), t.name), 'photo_deleted', '1'
      from public.trips t where t.id = old.trip_id;
  end if;
  return null;
end;
$$;

drop trigger if exists photo_deleted on public.trip_photos;
create trigger photo_deleted after delete on public.trip_photos
  for each row execute function public.photo_deleted();

-- Every photo file the signed-in user uploaded, also in trips they are no longer in.
-- Used when deleting an account, so no file of theirs stays behind.
create or replace function public.my_photo_files()
returns text[]
language sql stable security definer
set search_path = ''
as $$
  select coalesce(array_agg(o.name), '{}') from storage.objects o
    where o.bucket_id = 'trip-photos' and o.owner_id = (select auth.uid())::text;
$$;

revoke execute on function public.detach_trip_account(uuid), public.photo_deleted() from public, anon, authenticated;
revoke execute on function
  public.transfer_trip(uuid, uuid), public.leave_trip(uuid), public.remove_trip_account(uuid), public.my_photo_files()
  from public, anon;
grant execute on function
  public.transfer_trip(uuid, uuid), public.leave_trip(uuid), public.remove_trip_account(uuid), public.my_photo_files()
  to authenticated;

commit;

-- Let the app see the new functions right away.
notify pgrst, 'reload schema';
