-- Personal packing lists, one per set of trip kinds (tags), offered again
-- when a new trip has the same or similar kinds.
-- Run in Supabase > SQL Editor after 004_expense_date_range.sql.

create table public.packing_templates (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Sorted kinds joined by commas, e.g. 'beach,domestic'; '' for a trip with no kind
  tag_key text not null,
  tags text[] not null default '{}',
  -- [{ "text": "Đồ bơi", "category": "clothes" }, …]
  items jsonb not null default '[]',
  saved_at timestamptz not null default now(),
  primary key (owner_id, tag_key)
);

alter table public.packing_templates enable row level security;

create policy "own packing templates" on public.packing_templates
  for all using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
