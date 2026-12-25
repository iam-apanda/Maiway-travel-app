-- Invites and shared trips: an invite link, joining with the owner's approval,
-- view or edit rights per member, personal and shared packing lists, notices.
-- Run in Supabase > SQL Editor after 006_trip_photos.sql. Safe to run more than once.
--
-- Who can do what:
--   owner   everything
--   editor  view, plus add/change itinerary, expenses and tasks
--   member  view, plus add photos and use the packing lists
-- A person only gets in when the owner approves their request.

begin;

/* ---------- members with an account ---------- */

alter table public.trip_members
  add column if not exists user_id uuid references auth.users (id) on delete set null,
  add column if not exists can_edit boolean not null default false,
  add column if not exists edit_requested_at timestamptz;

create unique index if not exists trip_members_trip_user on public.trip_members (trip_id, user_id)
  where user_id is not null;
create index if not exists trip_members_user on public.trip_members (user_id);

-- "Mình" is the owner's own row, created with every trip.
update public.trip_members m
  set user_id = t.owner_id
  from public.trips t
  where t.id = m.trip_id
    and m.id = (select x.id from public.trip_members x where x.trip_id = t.id and x.name = 'Mình' limit 1)
    and not exists (select 1 from public.trip_members x where x.trip_id = t.id and x.user_id = t.owner_id);

-- The same link for new trips.
create or replace function public.link_owner_member()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is null and new.name = 'Mình' then
    select t.owner_id into new.user_id from public.trips t
      where t.id = new.trip_id
        and not exists (select 1 from public.trip_members x where x.trip_id = t.id and x.user_id = t.owner_id);
  end if;
  return new;
end;
$$;

drop trigger if exists link_owner_member on public.trip_members;
create trigger link_owner_member before insert on public.trip_members
  for each row execute function public.link_owner_member();

/* ---------- who can do what (used by every policy below) ---------- */

create or replace function public.is_trip_owner(t uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.trips where id = t and owner_id = (select auth.uid()));
$$;

create or replace function public.can_access_trip(t uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.trips where id = t and owner_id = (select auth.uid()))
      or exists (select 1 from public.trip_members where trip_id = t and user_id = (select auth.uid()));
$$;

create or replace function public.can_edit_trip(t uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.trips where id = t and owner_id = (select auth.uid()))
      or exists (select 1 from public.trip_members where trip_id = t and user_id = (select auth.uid()) and can_edit);
$$;

/* ---------- packing: personal (owner_id set) or shared (owner_id null) ---------- */

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'packing_items' and column_name = 'owner_id'
  ) then
    alter table public.packing_items add column owner_id uuid references auth.users (id) on delete cascade;
    -- Lists made so far belong to the trip's owner.
    update public.packing_items p set owner_id = t.owner_id from public.trips t where t.id = p.trip_id;
    alter table public.packing_items alter column owner_id set default auth.uid();
  end if;
end;
$$;

/* ---------- policies ---------- */

drop policy if exists "own trips" on public.trips;
drop policy if exists "see trips" on public.trips;
drop policy if exists "create own trips" on public.trips;
drop policy if exists "change own trips" on public.trips;
drop policy if exists "delete own trips" on public.trips;
create policy "see trips" on public.trips for select
  using (owner_id = (select auth.uid()) or public.can_access_trip(id));
create policy "create own trips" on public.trips for insert
  with check (owner_id = (select auth.uid()));
create policy "change own trips" on public.trips for update
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "delete own trips" on public.trips for delete
  using (owner_id = (select auth.uid()));

-- The owner adds and removes names. Accounts and rights only change through the functions below.
revoke update on public.trip_members from authenticated;
drop policy if exists "own trip members" on public.trip_members;
drop policy if exists "see trip members" on public.trip_members;
drop policy if exists "add trip members" on public.trip_members;
drop policy if exists "remove trip members" on public.trip_members;
create policy "see trip members" on public.trip_members for select
  using (public.can_access_trip(trip_id));
create policy "add trip members" on public.trip_members for insert
  with check (
    public.is_trip_owner(trip_id)
    and (user_id is null or user_id = (select auth.uid()))
    and not can_edit and edit_requested_at is null
  );
create policy "remove trip members" on public.trip_members for delete
  using (public.is_trip_owner(trip_id) and user_id is null);

drop policy if exists "own transports" on public.transports;
drop policy if exists "see transports" on public.transports;
drop policy if exists "change transports" on public.transports;
create policy "see transports" on public.transports for select
  using (public.can_access_trip(trip_id));
create policy "change transports" on public.transports for all
  using (public.is_trip_owner(trip_id)) with check (public.is_trip_owner(trip_id));

drop policy if exists "own tasks" on public.tasks;
drop policy if exists "see tasks" on public.tasks;
drop policy if exists "change tasks" on public.tasks;
create policy "see tasks" on public.tasks for select
  using (public.can_access_trip(trip_id));
create policy "change tasks" on public.tasks for all
  using (public.can_edit_trip(trip_id)) with check (public.can_edit_trip(trip_id));

drop policy if exists "own itinerary items" on public.itinerary_items;
drop policy if exists "see itinerary items" on public.itinerary_items;
drop policy if exists "change itinerary items" on public.itinerary_items;
create policy "see itinerary items" on public.itinerary_items for select
  using (public.can_access_trip(trip_id));
create policy "change itinerary items" on public.itinerary_items for all
  using (public.can_edit_trip(trip_id)) with check (public.can_edit_trip(trip_id));

drop policy if exists "own expenses" on public.expenses;
drop policy if exists "see expenses" on public.expenses;
drop policy if exists "change expenses" on public.expenses;
create policy "see expenses" on public.expenses for select
  using (public.can_access_trip(trip_id));
create policy "change expenses" on public.expenses for all
  using (public.can_edit_trip(trip_id)) with check (public.can_edit_trip(trip_id));

-- Your own items, plus the shared list of a trip you are in.
drop policy if exists "own packing items" on public.packing_items;
drop policy if exists "own and shared packing items" on public.packing_items;
create policy "own and shared packing items" on public.packing_items for all
  using (public.can_access_trip(trip_id) and (owner_id is null or owner_id = (select auth.uid())))
  with check (public.can_access_trip(trip_id) and (owner_id is null or owner_id = (select auth.uid())));

-- Photo files: everyone in the trip sees and adds, only the uploader or the trip's owner removes.
drop policy if exists "remove trip photo files" on storage.objects;
create policy "remove trip photo files" on storage.objects for delete to authenticated
  using (
    bucket_id = 'trip-photos'
    and (
      public.is_trip_owner(public.trip_of_path(name))
      or (owner_id = (select auth.uid())::text and public.can_access_trip(public.trip_of_path(name)))
    )
  );

/* ---------- invites, requests, notices ---------- */

-- One link per trip; making a new one replaces it.
create table if not exists public.trip_invites (
  trip_id uuid primary key references public.trips (id) on delete cascade,
  token text not null unique,
  expires_at timestamptz not null
);

create table if not exists public.trip_join_requests (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The existing name this person says is theirs; null to join under a new name
  member_id uuid references public.trip_members (id) on delete set null,
  name text not null,
  email text not null,
  trip_name text not null,
  created_at timestamptz not null default now(),
  unique (trip_id, user_id)
);
create index if not exists trip_join_requests_user on public.trip_join_requests (user_id);

-- What happened to you; written only by the functions below, deleted when read.
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  trip_name text not null,
  kind text not null,
  created_at timestamptz not null default now()
);
create index if not exists notices_user on public.notices (user_id);

alter table public.trip_invites enable row level security;
alter table public.trip_join_requests enable row level security;
alter table public.notices enable row level security;

revoke all on public.trip_invites, public.trip_join_requests, public.notices from anon, authenticated;
grant select, delete on public.trip_invites, public.trip_join_requests, public.notices to authenticated;

drop policy if exists "see own trip invite" on public.trip_invites;
drop policy if exists "turn off own trip invite" on public.trip_invites;
create policy "see own trip invite" on public.trip_invites for select using (public.is_trip_owner(trip_id));
create policy "turn off own trip invite" on public.trip_invites for delete using (public.is_trip_owner(trip_id));

drop policy if exists "see join requests" on public.trip_join_requests;
drop policy if exists "cancel own join request" on public.trip_join_requests;
create policy "see join requests" on public.trip_join_requests for select
  using (user_id = (select auth.uid()) or public.is_trip_owner(trip_id));
create policy "cancel own join request" on public.trip_join_requests for delete
  using (user_id = (select auth.uid()));

drop policy if exists "see own notices" on public.notices;
drop policy if exists "clear own notices" on public.notices;
create policy "see own notices" on public.notices for select using (user_id = (select auth.uid()));
create policy "clear own notices" on public.notices for delete using (user_id = (select auth.uid()));

/* ---------- actions ---------- */

create or replace function public.notify_member(p_user uuid, p_trip uuid, p_kind text)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.notices (user_id, trip_id, trip_name, kind)
  select p_user, t.id, coalesce(nullif(t.destination, ''), t.name), p_kind from public.trips t where t.id = p_trip;
$$;

-- Owner: make (or replace) the invite link, valid for 24 hours. p_name is how others see the owner.
create or replace function public.create_trip_invite(p_trip uuid, p_name text)
returns table (token text, expires_at timestamptz)
language plpgsql security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_uid uuid := auth.uid();
begin
  if not public.is_trip_owner(p_trip) then raise exception 'Chỉ chủ chuyến mới mời được.'; end if;
  if v_name = '' or lower(v_name) = 'mình' or length(v_name) > 40 then
    raise exception 'Nhập tên của bạn (tối đa 40 ký tự) để mọi người nhận ra.';
  end if;
  if exists (
    select 1 from public.trip_members m
    where m.trip_id = p_trip and lower(m.name) = lower(v_name) and m.user_id is distinct from v_uid
  ) then
    raise exception 'Trong chuyến đã có người tên "%".', v_name;
  end if;

  update public.trip_members m set name = v_name where m.trip_id = p_trip and m.user_id = v_uid;
  if not found then
    insert into public.trip_members (trip_id, name, user_id) values (p_trip, v_name, v_uid);
  end if;

  return query
    insert into public.trip_invites as i (trip_id, token, expires_at)
    values (
      p_trip,
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      now() + interval '24 hours'
    )
    on conflict (trip_id) do update set token = excluded.token, expires_at = excluded.expires_at
    returning i.token, i.expires_at;
end;
$$;

-- Anyone signed in who has the link: what they are being invited to.
create or replace function public.get_trip_invite(p_token text)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_invite public.trip_invites;
  v_trip public.trips;
  v_status text;
begin
  if v_uid is null then return null; end if;
  select * into v_invite from public.trip_invites where token = p_token;
  if not found then return null; end if;
  select * into v_trip from public.trips where id = v_invite.trip_id;

  if public.can_access_trip(v_trip.id) then v_status := 'member';
  elsif exists (select 1 from public.trip_join_requests where trip_id = v_trip.id and user_id = v_uid) then
    v_status := 'pending';
  elsif v_invite.expires_at <= now() then return jsonb_build_object('status', 'expired');
  else v_status := 'open';
  end if;

  return jsonb_build_object(
    'status', v_status,
    'tripId', v_trip.id,
    'name', v_trip.name,
    'destination', v_trip.destination,
    'startDate', v_trip.start_date,
    'endDate', v_trip.end_date,
    'inviter', (select m.name from public.trip_members m where m.trip_id = v_trip.id and m.user_id = v_trip.owner_id),
    'members', (
      select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'taken', m.user_id is not null) order by m.name), '[]')
      from public.trip_members m where m.trip_id = v_trip.id
    )
  );
end;
$$;

-- Ask to join, as an existing name (p_member) or a new one (p_name).
create or replace function public.request_join(p_token text, p_member uuid, p_name text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_trip uuid;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_uid is null then raise exception 'Hãy đăng nhập trước.'; end if;
  select i.trip_id into v_trip from public.trip_invites i where i.token = p_token and i.expires_at > now();
  if not found then raise exception 'Link mời đã hết hạn hoặc đã bị tắt.'; end if;
  if public.can_access_trip(v_trip) then raise exception 'Bạn đã ở trong chuyến này.'; end if;

  if p_member is not null then
    select m.name into v_name from public.trip_members m
      where m.id = p_member and m.trip_id = v_trip and m.user_id is null;
    if not found then raise exception 'Tên này đã có người nhận. Hãy chọn tên khác.'; end if;
  else
    if v_name = '' or lower(v_name) = 'mình' or length(v_name) > 40 then
      raise exception 'Nhập tên của bạn (tối đa 40 ký tự).';
    end if;
    if exists (select 1 from public.trip_members m where m.trip_id = v_trip and lower(m.name) = lower(v_name)) then
      raise exception 'Trong chuyến đã có người tên "%". Nếu là bạn, hãy chọn tên đó.', v_name;
    end if;
  end if;
  if (select count(*) from public.trip_join_requests r where r.trip_id = v_trip and r.user_id <> v_uid) >= 50 then
    raise exception 'Chuyến này đang có quá nhiều yêu cầu chờ duyệt.';
  end if;

  insert into public.trip_join_requests (trip_id, user_id, member_id, name, email, trip_name)
  select v_trip, v_uid, p_member, v_name, coalesce(u.email, ''), coalesce(nullif(t.destination, ''), t.name)
    from auth.users u, public.trips t where u.id = v_uid and t.id = v_trip
  on conflict (trip_id, user_id) do update set member_id = excluded.member_id, name = excluded.name;
end;
$$;

-- Owner: let someone in, or not.
create or replace function public.answer_join(p_request uuid, p_accept boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_req public.trip_join_requests;
begin
  select * into v_req from public.trip_join_requests where id = p_request for update;
  if not found then raise exception 'Yêu cầu này không còn nữa.'; end if;
  if not public.is_trip_owner(v_req.trip_id) then raise exception 'Chỉ chủ chuyến mới duyệt được.'; end if;

  if p_accept then
    if v_req.member_id is not null then
      update public.trip_members set user_id = v_req.user_id, can_edit = false, edit_requested_at = null
        where id = v_req.member_id and user_id is null;
      if not found then raise exception 'Tên "%" đã có người khác nhận. Hãy từ chối yêu cầu này.', v_req.name; end if;
    else
      if exists (
        select 1 from public.trip_members m where m.trip_id = v_req.trip_id and lower(m.name) = lower(v_req.name)
      ) then
        raise exception 'Trong chuyến đã có người tên "%". Hãy từ chối và nhờ họ chọn lại tên.', v_req.name;
      end if;
      insert into public.trip_members (trip_id, name, user_id) values (v_req.trip_id, v_req.name, v_req.user_id);
    end if;
    update public.trips set travel_type = 'group' where id = v_req.trip_id and travel_type = 'solo';
  end if;

  delete from public.trip_join_requests where id = p_request;
  perform public.notify_member(v_req.user_id, v_req.trip_id, case when p_accept then 'join_approved' else 'join_rejected' end);
end;
$$;

-- Member: ask the owner for edit rights.
create or replace function public.request_edit(p_trip uuid)
returns void
language sql security definer
set search_path = ''
as $$
  update public.trip_members set edit_requested_at = now()
    where trip_id = p_trip and user_id = auth.uid() and not can_edit and edit_requested_at is null;
$$;

-- Owner: give, refuse or take back edit rights.
create or replace function public.set_member_edit(p_member uuid, p_allow boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_m public.trip_members;
begin
  select * into v_m from public.trip_members where id = p_member for update;
  if not found or not public.is_trip_owner(v_m.trip_id) then
    raise exception 'Chỉ chủ chuyến mới đổi được quyền.';
  end if;
  if v_m.user_id is null or v_m.user_id = auth.uid() then raise exception 'Không đổi được quyền của người này.'; end if;

  update public.trip_members set can_edit = p_allow, edit_requested_at = null where id = p_member;
  if p_allow and not v_m.can_edit then
    perform public.notify_member(v_m.user_id, v_m.trip_id, 'edit_granted');
  elsif not p_allow and v_m.can_edit then
    perform public.notify_member(v_m.user_id, v_m.trip_id, 'edit_revoked');
  elsif not p_allow and v_m.edit_requested_at is not null then
    perform public.notify_member(v_m.user_id, v_m.trip_id, 'edit_declined');
  end if;
end;
$$;

-- Owner: remove someone who has joined. Their name stays when expenses use it, so nobody's balance changes.
create or replace function public.remove_trip_account(p_member uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_m public.trip_members;
begin
  select * into v_m from public.trip_members where id = p_member for update;
  if not found or not public.is_trip_owner(v_m.trip_id) then
    raise exception 'Chỉ chủ chuyến mới xoá được thành viên.';
  end if;
  if v_m.user_id is null or v_m.user_id = auth.uid() then raise exception 'Không xoá được người này.'; end if;

  delete from public.packing_items where trip_id = v_m.trip_id and owner_id = v_m.user_id;
  if exists (
    select 1 from public.expenses e
    where e.trip_id = v_m.trip_id and (e.paid_by = p_member or p_member = any (e.split_among))
  ) then
    update public.trip_members set user_id = null, can_edit = false, edit_requested_at = null where id = p_member;
  else
    delete from public.trip_members where id = p_member;
  end if;
  perform public.notify_member(v_m.user_id, v_m.trip_id, 'removed');
end;
$$;

-- Signed-in users only; notify_member is for the functions above alone.
revoke execute on function
  public.notify_member(uuid, uuid, text)
  from public, anon, authenticated;
revoke execute on function
  public.is_trip_owner(uuid), public.can_access_trip(uuid), public.can_edit_trip(uuid),
  public.create_trip_invite(uuid, text), public.get_trip_invite(text), public.request_join(text, uuid, text),
  public.answer_join(uuid, boolean), public.request_edit(uuid), public.set_member_edit(uuid, boolean),
  public.remove_trip_account(uuid)
  from public, anon;
grant execute on function
  public.is_trip_owner(uuid), public.can_access_trip(uuid), public.can_edit_trip(uuid),
  public.create_trip_invite(uuid, text), public.get_trip_invite(text), public.request_join(text, uuid, text),
  public.answer_join(uuid, boolean), public.request_edit(uuid), public.set_member_edit(uuid, boolean),
  public.remove_trip_account(uuid)
  to authenticated;

commit;

-- Let the app see the new tables and functions right away.
notify pgrst, 'reload schema';
