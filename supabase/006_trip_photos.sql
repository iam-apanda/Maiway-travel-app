-- Photo journal: photos taken during or after a trip.
-- Run in Supabase > SQL Editor after 005_packing_templates.sql. Safe to run more than once.
--
-- Files live in the private Storage bucket "trip-photos" under "<trip id>/<photo id>.jpg"
-- (plus "<photo id>_t.jpg", a small preview). The app shrinks photos on the phone before
-- upload (about 300–600 KB each); the limits below are a server-side backstop.

/* ---------- who may see a trip ---------- */

-- One place that decides access to a trip. Today: its owner. When invites arrive,
-- only this function changes and every photo rule below follows.
create or replace function public.can_access_trip(t uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.trips where id = t and owner_id = (select auth.uid()));
$$;

-- Trip id from a Storage path "<trip id>/…"; null when the path does not start with an id.
create or replace function public.trip_of_path(path text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(path, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(path, '/', 1)::uuid
  end;
$$;

revoke all on function public.can_access_trip(uuid) from public, anon;
grant execute on function public.can_access_trip(uuid) to authenticated;
grant execute on function public.trip_of_path(text) to authenticated;

/* ---------- photo rows ---------- */

create table if not exists public.trip_photos (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  storage_path text not null unique,
  thumb_path text not null unique,
  -- When the photo was taken, local time, from the photo's own data (else the file date)
  taken_at timestamp,
  width int not null check (width between 1 and 4096),
  height int not null check (height between 1 and 4096),
  -- Size of the full photo plus its preview, in bytes
  bytes int not null check (bytes between 1 and 4 * 1024 * 1024),
  uploaded_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  uploaded_at timestamptz not null default now()
);

create index if not exists trip_photos_trip_idx on public.trip_photos (trip_id, taken_at);

grant select, insert, delete on public.trip_photos to authenticated;

alter table public.trip_photos enable row level security;

drop policy if exists "see trip photos" on public.trip_photos;
create policy "see trip photos" on public.trip_photos for select
  using ((select public.can_access_trip(trip_id)));

-- Only from the trip's first day (one day of slack for time zones), as the uploader.
drop policy if exists "add trip photos" on public.trip_photos;
create policy "add trip photos" on public.trip_photos for insert
  with check (
    (select public.can_access_trip(trip_id))
    and uploaded_by = (select auth.uid())
    and exists (select 1 from public.trips t where t.id = trip_id and t.start_date <= current_date + 1)
  );

-- The uploader or the trip owner.
drop policy if exists "remove trip photos" on public.trip_photos;
create policy "remove trip photos" on public.trip_photos for delete
  using (
    (select public.can_access_trip(trip_id))
    and (
      uploaded_by = (select auth.uid())
      or exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid()))
    )
  );

-- At most 300 photos per trip.
create or replace function public.limit_trip_photos()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.trip_photos where trip_id = new.trip_id) >= 300 then
    raise exception 'Chuyến đi đã đủ 300 ảnh' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists limit_trip_photos on public.trip_photos;
create trigger limit_trip_photos before insert on public.trip_photos
  for each row execute function public.limit_trip_photos();

/* ---------- files ---------- */

-- Private bucket: files are only reachable through short-lived signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-photos', 'trip-photos', false, 3 * 1024 * 1024, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "see trip photo files" on storage.objects;
create policy "see trip photo files" on storage.objects for select to authenticated
  using (bucket_id = 'trip-photos' and (select public.can_access_trip(public.trip_of_path(name))));

drop policy if exists "add trip photo files" on storage.objects;
create policy "add trip photo files" on storage.objects for insert to authenticated
  with check (bucket_id = 'trip-photos' and (select public.can_access_trip(public.trip_of_path(name))));

drop policy if exists "remove trip photo files" on storage.objects;
create policy "remove trip photo files" on storage.objects for delete to authenticated
  using (bucket_id = 'trip-photos' and (select public.can_access_trip(public.trip_of_path(name))));
