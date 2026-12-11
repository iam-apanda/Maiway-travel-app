-- Phase 3: trip budget and shared expenses (the "Chi phí" tab).
-- Run in Supabase > SQL Editor after 002_itinerary.sql.

alter table public.trips add column budget bigint check (budget >= 0);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null,
  -- 'settle' rows are repayments between members, not spending
  category text not null check (category in ('stay', 'food', 'transport', 'other', 'settle')),
  amount bigint not null check (amount > 0), -- whole đồng
  paid_by uuid references public.trip_members (id) on delete set null,
  split_among uuid[] not null default '{}', -- trip_members ids sharing the cost equally
  spent_on date not null,
  created_at timestamptz not null default now()
);

create index on public.expenses (trip_id);

grant select, insert, update, delete on public.expenses to authenticated;

alter table public.expenses enable row level security;

create policy "own expenses" on public.expenses for all
  using (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.owner_id = (select auth.uid())));
