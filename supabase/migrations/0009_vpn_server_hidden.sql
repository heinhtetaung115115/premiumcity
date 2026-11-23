-- Hide old VPN servers from the admin list (nothing is deleted).
alter table public.vpn_servers add column if not exists hidden_at timestamptz;
