-- "Ask customer to fix info": the admin asks the customer to correct some of
-- the details they typed at checkout (e.g. a wrong Spotify password). The
-- order stays paid and pending; only these columns change.
alter table public.order_items add column if not exists fix_request jsonb;
alter table public.order_items add column if not exists fix_history jsonb not null default '[]'::jsonb;
create index if not exists order_items_fix_request_idx on public.order_items ((fix_request is not null));
