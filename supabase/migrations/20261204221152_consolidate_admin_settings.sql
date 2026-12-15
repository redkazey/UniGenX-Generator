-- Consolidação idempotente das etapas 6 e 7.
-- Os enums e as tabelas são criados aqui apenas se ainda não existirem.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'order_type' and typnamespace = 'public'::regnamespace) then
    create type public.order_type as enum ('config', 'zip');
  end if;
  if not exists (select 1 from pg_type where typname = 'order_provider' and typnamespace = 'public'::regnamespace) then
    create type public.order_provider as enum ('mercadopago', 'infinitypay');
  end if;
  if not exists (select 1 from pg_type where typname = 'order_status' and typnamespace = 'public'::regnamespace) then
    create type public.order_status as enum ('pending', 'paid', 'expired', 'failed');
  end if;
end
$$;

create table if not exists public.settings (
  id int primary key default 1,
  price_config numeric not null default 9.90,
  price_zip numeric not null default 19.90,
  payment_provider public.order_provider not null default 'mercadopago',
  dev_mode boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint settings_single_row check (id = 1)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  mac_encrypted text not null,
  mac_preview text not null,
  type public.order_type not null,
  price numeric not null,
  provider public.order_provider not null,
  status public.order_status not null default 'pending',
  payment_id text,
  pix_qr_code text,
  pix_copy_paste text,
  checkout_url text,
  download_token uuid unique,
  token_expires_at timestamptz,
  folder_name text,
  channel text,
  user_id_custom text,
  serial text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  password_hash text not null,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.admins enable row level security;

insert into public.settings (id, price_config, price_zip, payment_provider)
values (1, 9.90, 19.90, 'mercadopago')
on conflict (id) do nothing;

insert into public.admins (password_hash, pin_hash)
select
  extensions.crypt('admin@redkazey123', extensions.gen_salt('bf', 12)),
  extensions.crypt('1289', extensions.gen_salt('bf', 12))
where not exists (select 1 from public.admins);

create index if not exists orders_status_created_at_idx on public.orders (status, created_at desc);
create index if not exists orders_download_token_idx on public.orders (download_token);
