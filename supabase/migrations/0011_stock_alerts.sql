-- "Notify me when back in stock": one row per customer per plan (variant).
-- The row is deleted once the back-in-stock email is sent, so a customer
-- gets one email and must tap "Notify me" again after the next sell-out.
create table if not exists public.stock_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  product_id uuid not null,
  variant_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, variant_id)
);
create index if not exists stock_alerts_variant_idx on public.stock_alerts(variant_id);
create index if not exists stock_alerts_product_idx on public.stock_alerts(product_id);

alter table public.stock_alerts enable row level security;
-- No policies: only the server (service role) can read or write it.
