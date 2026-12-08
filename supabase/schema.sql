-- Phase 1 schema: trips, members, transport legs, packing list, tasks.
-- Later phases add their own files: run 002_itinerary.sql after this one.
-- Not applied yet. Run it in Supabase > SQL Editor when the app moves from
-- on-device storage to Supabase (together with sign-in).
-- Every table is protected by Row Level Security: a user only sees their own rows.

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  destination text not null default '',
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  travel_type text not null check (travel_type in ('solo', 'family', 'group')),
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  name text not null
);

create table public.transports (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  mode text not null check (mode in ('flight', 'bus', 'car', 'train')),
  from_place text not null default '',
  to_place text not null default '',
  depart_at timestamp not null, -- local time at the departure point
  note text
);

create table public.packing_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  text text not null,
  category text not null,
  done boolean not null default false
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  transport_id uuid references public.transports (id) on delete cascade,
  text text not null,
  due_at timestamp,
  done boolean not null default false,
  details text[]
);

create index on public.trips (owner_id);
create index on public.trip_members (trip_id);
create index on public.transports (trip_id);
create index on public.packing_items (trip_id);
create index on public.tasks (trip_id);

-- Table access: signed-in users only (this project does not grant it automatically).
-- Anonymous visitors get nothing. Policies below then narrow it to the user's own rows.
grant select, insert, update, delete
  on public.trips, public.trip_members, public.transports, public.packing_items, public.tasks
  to authenticated;

-- Row Level Security
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.transports enable row level security;
alter table public.packing_items enable row level security;
alter table public.tasks enable row level security;

create policy "own trips" on public.trips
  for all using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Child tables: allowed when the parent trip belongs to the user.
create policy "own trip members" on public.trip_members for all
  using (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));

create policy "own transports" on public.transports for all
  using (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));

create policy "own packing items" on public.packing_items for all
  using (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));

create policy "own tasks" on public.tasks for all
  using (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));
