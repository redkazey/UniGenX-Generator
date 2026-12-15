-- Tabelas principais do app (idempotente: seguro se já existirem).

create table if not exists public.settings (
  id integer primary key default 1,
  price_config numeric not null default 9.9,
  price_zip numeric not null default 19.9,
  payment_provider text not null default 'mercadopago',
  dev_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  mac_encrypted text,
  mac_preview text,
  type text,
  folder_name text,
  channel text,
  user_id_custom text,
  serial text,
  price numeric not null default 0,
  provider text,
  status text not null default 'pending',
  payment_id text,
  pix_qr_code text,
  pix_copy_paste text,
  checkout_url text,
  paid_at timestamptz,
  download_token text,
  token_expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.orders add column if not exists coupon_code text;

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_percent integer not null default 0,
  is_vip boolean not null default false,
  max_uses integer,
  uses integer not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- Acesso só pelo servidor (service role ignora RLS); visitantes não leem nada.
alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.coupons enable row level security;
