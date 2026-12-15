GRANT ALL ON TABLE public.orders, public.settings, public.coupons TO service_role;
REVOKE ALL ON TABLE public.orders, public.settings, public.coupons FROM anon, authenticated;
CREATE INDEX IF NOT EXISTS orders_payment_id_idx ON public.orders (payment_id);
CREATE INDEX IF NOT EXISTS orders_download_token_idx ON public.orders (download_token);
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_idx ON public.orders (status);
CREATE INDEX IF NOT EXISTS coupons_created_at_idx ON public.coupons (created_at DESC);
