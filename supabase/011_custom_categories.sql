-- Let the owner add spending categories of their own to a trip.
-- Run in Supabase > SQL Editor after 010_expense_approval.sql. Safe to run more than once.
--
-- A category of the trip's own has an id like "xmjk3f9a2q7" and its name in trips.category_labels:
--   {"stay": "Khách sạn", "food": null, "xmjk3f9a2q7": "Quà lưu niệm"}

begin;

alter table public.expenses drop constraint if exists expenses_category_check;
alter table public.expenses add constraint expenses_category_check
  check (category ~ '^(stay|food|transport|other|settle|x[0-9a-z]{10})$');

commit;
