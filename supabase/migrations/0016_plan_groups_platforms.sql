-- Grouped plans (e.g. Gold / Platinum × 1 month / 6 months / 1 year) and
-- "Available on all platforms" icons for the product page.
alter table public.products add column if not exists plan_groups jsonb;
alter table public.products add column if not exists platforms jsonb;
