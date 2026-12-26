-- Rename or remove spending categories per trip, and ask the owner before deleting expenses
-- (or taking someone out of a split) once a trip has started.
-- Run in Supabase > SQL Editor after 009_handover_leave.sql. Safe to run more than once.
--
--   before the first day   owner and editors delete freely
--   from the first day on  the owner deletes freely, editors send a request the owner answers
-- A solo trip has only its owner, so nothing there ever waits for approval.

begin;

/* ---------- categories ---------- */

-- Changes to the built-in categories: {"stay": "Khách sạn"} renames one, {"food": null} removes it.
-- Only the owner can update a trip, so only the owner changes these.
alter table public.trips add column if not exists category_labels jsonb not null default '{}'
  check (jsonb_typeof(category_labels) = 'object');

/* ---------- requests ---------- */

create table if not exists public.expense_requests (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  -- One open request per expense
  expense_id uuid not null unique references public.expenses (id) on delete cascade,
  requested_by uuid not null references auth.users (id) on delete cascade,
  -- Members to take out of the split; null = delete the whole expense
  remove_members uuid[],
  created_at timestamptz not null default now()
);
create index if not exists expense_requests_trip on public.expense_requests (trip_id);
create index if not exists expense_requests_user on public.expense_requests (requested_by);

alter table public.expense_requests enable row level security;
revoke all on public.expense_requests from anon, authenticated;
grant select, delete on public.expense_requests to authenticated;

drop policy if exists "see expense requests" on public.expense_requests;
drop policy if exists "cancel own expense request" on public.expense_requests;
create policy "see expense requests" on public.expense_requests for select
  using (public.can_access_trip(trip_id));
create policy "cancel own expense request" on public.expense_requests for delete
  using (requested_by = (select auth.uid()));

/* ---------- the rule ---------- */

create or replace function public.trip_started(t uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trips
    where id = t and start_date <= (now() at time zone 'Asia/Ho_Chi_Minh')::date
  );
$$;

-- Not security definer: inside answer_expense_request, and when a whole trip or a member is
-- deleted, current_user is the tables' owner, so those changes are let through.
create or replace function public.guard_expense_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    if new.trip_id <> old.trip_id then raise exception 'Không chuyển được khoản chi sang chuyến khác.'; end if;
    if old.split_among <@ new.split_among then return new; end if;
  end if;
  if public.trip_started(old.trip_id) and not public.is_trip_owner(old.trip_id) then
    raise exception 'Chuyến đã bắt đầu nên cần chủ chuyến đồng ý trước khi xoá.';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists guard_expense_change on public.expenses;
create trigger guard_expense_change before update or delete on public.expenses
  for each row execute function public.guard_expense_change();

/* ---------- asking and answering ---------- */

-- Editor: ask to delete an expense, or to take p_remove out of its split.
create or replace function public.request_expense_change(p_expense uuid, p_remove uuid[] default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_e public.expenses;
begin
  select * into v_e from public.expenses where id = p_expense for update;
  if not found or not public.can_edit_trip(v_e.trip_id) then
    raise exception 'Bạn không có quyền sửa khoản này, hoặc khoản này đã bị xoá.';
  end if;
  if p_remove is not null and (cardinality(p_remove) = 0 or not p_remove <@ v_e.split_among) then
    raise exception 'Danh sách người chia vừa thay đổi. Hãy mở lại khoản chi rồi thử lại.';
  end if;
  if p_remove is not null and v_e.split_among <@ p_remove then
    raise exception 'Khoản chi cần ít nhất một người chia tiền.';
  end if;
  -- Your own request can be changed; someone else's has to be answered first.
  insert into public.expense_requests as r (trip_id, expense_id, requested_by, remove_members)
    values (v_e.trip_id, p_expense, auth.uid(), p_remove)
    on conflict (expense_id) do update set remove_members = excluded.remove_members, created_at = now()
      where r.requested_by = auth.uid();
  if not found then raise exception 'Khoản này đang có yêu cầu khác chờ chủ chuyến duyệt.'; end if;
end;
$$;

-- Owner: do what was asked, or not. The person who asked is told.
create or replace function public.answer_expense_request(p_request uuid, p_accept boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_r public.expense_requests;
  v_e public.expenses;
  v_split uuid[];
begin
  select * into v_r from public.expense_requests where id = p_request;
  if not found then raise exception 'Yêu cầu này không còn nữa.'; end if;
  if not public.is_trip_owner(v_r.trip_id) then raise exception 'Chỉ chủ chuyến mới duyệt được.'; end if;
  -- Expense first, as in request_expense_change; then read the request again as it may have changed.
  select * into v_e from public.expenses where id = v_r.expense_id for update;
  select * into v_r from public.expense_requests where id = p_request for update;
  if not found then raise exception 'Yêu cầu này không còn nữa.'; end if;

  if p_accept and v_r.remove_members is not null then
    select coalesce(array_agg(x order by i), '{}') into v_split
      from unnest(v_e.split_among) with ordinality as s (x, i) where x <> all (v_r.remove_members);
    if cardinality(v_split) = 0 then
      raise exception 'Khoản chi cần ít nhất một người chia tiền. Hãy từ chối yêu cầu này.';
    end if;
    update public.expenses set split_among = v_split where id = v_e.id;
  end if;
  delete from public.expense_requests where id = p_request;
  if p_accept and v_r.remove_members is null then delete from public.expenses where id = v_e.id; end if;

  insert into public.notices (user_id, trip_id, trip_name, kind, detail)
  select v_r.requested_by, t.id, coalesce(nullif(t.destination, ''), t.name),
      case when p_accept then 'expense_approved' else 'expense_declined' end, v_e.title
    from public.trips t
    where t.id = v_r.trip_id and v_r.requested_by <> auth.uid()
      and exists (select 1 from public.trip_members m where m.trip_id = t.id and m.user_id = v_r.requested_by);
end;
$$;

revoke execute on function public.guard_expense_change() from public, anon, authenticated;
revoke execute on function
  public.trip_started(uuid), public.request_expense_change(uuid, uuid[]), public.answer_expense_request(uuid, boolean)
  from public, anon;
grant execute on function
  public.trip_started(uuid), public.request_expense_change(uuid, uuid[]), public.answer_expense_request(uuid, boolean)
  to authenticated;

commit;

-- Let the app see the new column, table and functions right away.
notify pgrst, 'reload schema';
