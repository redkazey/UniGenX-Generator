CREATE TABLE IF NOT EXISTS public.admins (
  id uuid primary key default gen_random_uuid(),
  password_hash text not null,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);
CREATE TABLE IF NOT EXISTS public.provider_configs (
  id int primary key default 1 check (id = 1),
  mercadopago_access_token text,
  mercadopago_public_key text,
  mercadopago_webhook_secret text,
  infinitypay_api_key text,
  infinitypay_handle text,
  infinitypay_webhook_secret text,
  updated_at timestamptz not null default now()
);
CREATE TABLE IF NOT EXISTS public.manual_payment_links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null default 'Pagamento manual',
  price numeric not null,
  type text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);
CREATE TABLE IF NOT EXISTS public.manual_payment_requests (
  id uuid primary key default gen_random_uuid(),
  link_id uuid references public.manual_payment_links(id) on delete set null,
  order_id uuid not null references public.orders(id) on delete cascade,
  release_code text not null unique,
  proof_file_name text,
  proof_mime_type text,
  proof_data text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
GRANT ALL ON TABLE public.admins, public.provider_configs, public.manual_payment_links, public.manual_payment_requests, public.orders, public.settings, public.coupons TO service_role;
REVOKE ALL ON TABLE public.admins, public.provider_configs, public.manual_payment_links, public.manual_payment_requests FROM anon, authenticated;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_payment_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_payment_requests ENABLE ROW LEVEL SECURITY;
INSERT INTO public.provider_configs (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
CREATE INDEX IF NOT EXISTS manual_payment_requests_status_idx ON public.manual_payment_requests(status, created_at desc);