-- Apps listed under "Works in these apps" on the Outline VPN product page.
-- Edited from /admin/vpn (name, where it runs, logo picture link, order).
create table if not exists public.vpn_apps (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  platforms text,
  logo_url text,
  position int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.vpn_apps enable row level security;
-- No policies: only the server (service role) can read or write it.

insert into public.vpn_apps (name, platforms, position)
select * from (values
  ('Outline', 'Phone · PC', 1),
  ('Hiddify', 'Phone · PC', 2),
  ('V2Box', 'iPhone · Mac', 3),
  ('Streisand', 'iPhone', 4),
  ('Shadowrocket', 'iPhone', 5),
  ('v2rayNG', 'Android', 6),
  ('NekoBox', 'Android', 7)
) as v(name, platforms, position)
where not exists (select 1 from public.vpn_apps);
