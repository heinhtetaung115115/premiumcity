-- Discount display: the old price shown crossed out next to the real price.
-- Customers always pay `price`; this is only shown when it is higher.
alter table public.product_variants add column if not exists compare_at_price numeric;
