-- Tasks can have a member in charge, and others can nudge that person.
-- Run in Supabase > SQL Editor after 007_sharing.sql. Safe to run more than once.
--
-- Assigning is part of editing tasks (owner and editors). The person in charge may tick
-- the task off even without edit rights, and change nothing else about it.
-- Anyone else in the trip may nudge them, once every 3 hours per task.

begin;

alter table public.tasks
  add column if not exists assignee_id uuid references public.trip_members (id) on delete set null,
  add column if not exists last_nudged_at timestamptz;
create index if not exists tasks_assignee on public.tasks (assignee_id);

-- For news about a task: which one, its text at the time, and who did it.
alter table public.notices
  add column if not exists task_id uuid references public.tasks (id) on delete cascade,
  add column if not exists detail text,
  add column if not exists actor text;
create index if not exists notices_task on public.notices (task_id);

/* ---------- ticking off your own task ---------- */

drop policy if exists "tick assigned tasks" on public.tasks;
create policy "tick assigned tasks" on public.tasks for update
  using (exists (select 1 from public.trip_members m where m.id = assignee_id and m.trip_id = tasks.trip_id and m.user_id = (select auth.uid())))
  with check (exists (select 1 from public.trip_members m where m.id = assignee_id and m.trip_id = tasks.trip_id and m.user_id = (select auth.uid())));

-- The policy above lets the row through; this limits the change to "done".
-- Not security definer: inside nudge_task current_user is the function's owner, so it is let through.
create or replace function public.guard_task_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
    and to_jsonb(new) - 'done' is distinct from to_jsonb(old) - 'done'
    and not public.can_edit_trip(old.trip_id)
  then
    raise exception 'Bạn chỉ đánh dấu xong được việc mình phụ trách.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_task_update on public.tasks;
create trigger guard_task_update before update on public.tasks
  for each row execute function public.guard_task_update();

/* ---------- telling the person in charge ---------- */

create or replace function public.task_assigned()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid;
  v_changed boolean := tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id;
begin
  -- Earlier news about this task no longer applies.
  if tg_op = 'UPDATE' and (v_changed or (new.done and not old.done)) then
    delete from public.notices where task_id = new.id;
  end if;
  if not v_changed or new.assignee_id is null then return null; end if;

  select m.user_id into v_user from public.trip_members m where m.id = new.assignee_id and m.trip_id = new.trip_id;
  if not found then raise exception 'Người phụ trách phải là thành viên của chuyến.'; end if;

  if v_user is not null and v_user is distinct from auth.uid() and not new.done then
    insert into public.notices (user_id, trip_id, trip_name, kind, task_id, detail, actor)
    select v_user, t.id, coalesce(nullif(t.destination, ''), t.name), 'task_assigned', new.id, new.text,
      (select m.name from public.trip_members m where m.trip_id = t.id and m.user_id = auth.uid())
    from public.trips t where t.id = new.trip_id;
  end if;
  return null;
end;
$$;

drop trigger if exists task_assigned on public.tasks;
create trigger task_assigned after insert or update on public.tasks
  for each row execute function public.task_assigned();

create or replace function public.nudge_task(p_task uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_task public.tasks;
  v_member public.trip_members;
begin
  select * into v_task from public.tasks where id = p_task for update;
  if not found or not public.can_access_trip(v_task.trip_id) then raise exception 'Việc này không còn nữa.'; end if;
  if v_task.done then raise exception 'Việc này đã xong rồi.'; end if;
  select * into v_member from public.trip_members where id = v_task.assignee_id;
  if not found then raise exception 'Việc này chưa có người phụ trách.'; end if;
  if v_member.user_id is null then
    raise exception '% chưa dùng Maiway nên chưa nhận được lời giục.', v_member.name;
  end if;
  if v_member.user_id = auth.uid() then raise exception 'Đây là việc của bạn.'; end if;
  if v_task.last_nudged_at > now() - interval '3 hours' then
    raise exception 'Vừa có người giục % rồi. Hãy thử lại sau.', v_member.name;
  end if;

  update public.tasks set last_nudged_at = now() where id = p_task;
  delete from public.notices where task_id = p_task;
  insert into public.notices (user_id, trip_id, trip_name, kind, task_id, detail, actor)
  select v_member.user_id, t.id, coalesce(nullif(t.destination, ''), t.name), 'task_nudge', p_task, v_task.text,
    (select m.name from public.trip_members m where m.trip_id = t.id and m.user_id = auth.uid())
  from public.trips t where t.id = v_task.trip_id;
end;
$$;

revoke execute on function public.guard_task_update(), public.task_assigned() from public, anon, authenticated;
revoke execute on function public.nudge_task(uuid) from public, anon;
grant execute on function public.nudge_task(uuid) to authenticated;

commit;

-- Let the app see the new columns and function right away.
notify pgrst, 'reload schema';
