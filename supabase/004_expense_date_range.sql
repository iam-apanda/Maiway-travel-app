-- Expenses that cover several days (homestay, car rental…): "từ ngày … đến ngày …".
-- Run in Supabase > SQL Editor after 003_expenses.sql. Safe to run more than once.

alter table public.expenses add column if not exists spent_until date;

alter table public.expenses drop constraint if exists expenses_spent_until_check;
alter table public.expenses add constraint expenses_spent_until_check
  check (spent_until is null or spent_until >= spent_on);
