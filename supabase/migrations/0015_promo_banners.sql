-- Promo banner slider on the home page (replaces the seasonal greeting card).
-- Edited from /admin/banners. kind = 'text' (title + colour) or 'image' (picture link).
create table if not exists public.promo_banners (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'text',
  tag text,
  title text,
  subtitle text,
  button_label text,
  link text,
  color text not null default 'rose',
  icon text not null default 'gift',
  image_url text,
  position int not null default 0,
  is_active boolean not null default true,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.promo_banners enable row level security;
-- No policies: only the server (service role) can read or write it.
