-- Phase 2: itinerary items (appointments and activities per day).
-- Run in Supabase > SQL Editor after schema.sql.

create table public.itinerary_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null,
  place text not null default '',
  start_at timestamp not null, -- local time at the destination
  end_at timestamp not null,
  is_fixed boolean not null default false, -- booked / cannot move (tour, show, restaurant booking)
  note text,
  check (end_at > start_at)
);

create index on public.itinerary_items (trip_id);

grant select, insert, update, delete on public.itinerary_items to authenticated;

alter table public.itinerary_items enable row level security;

create policy "own itinerary items" on public.itinerary_items for all
  using (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));
