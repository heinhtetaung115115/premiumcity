-- Business groups: many VPN keys for one partner company, one shared link,
-- created and renewed together. Existing keys are not touched.
create table if not exists public.vpn_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,            -- secret part of the partner's link
  name text not null,                   -- company name, also the key name prefix
  contact text,
  country text,
  size int not null,                    -- how many keys the group should have
  data_limit_bytes bigint not null default 0, -- per key, per month (0 = unlimited)
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.vpn_groups enable row level security;
-- No policies: only the server (service role) can read or write it.

alter table public.vpn_subscriptions add column if not exists group_id uuid references public.vpn_groups(id);
create index if not exists vpn_subscriptions_group_idx on public.vpn_subscriptions(group_id);
