-- Etapas 10, 11 e 13: configuração de provedores, modo sandbox e pagamentos manuais.
do $$
begin
  if exists (select 1 from pg_type where typname = 'order_provider' and typnamespace = 'public'::regnamespace) then
    if not exists (select 1 from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname='order_provider' and e.enumlabel='manual') then
      alter type public.order_provider add value 'manual';
    end if;
  end if;
end
$$;

create table if not exists public.provider_configs (
  id int primary key default 1 check (id = 1),
  mercadopago_access_token text,
  mercadopago_public_key text,
  mercadopago_webhook_secret text,
  infinitypay_api_key text,
  infinitypay_handle text,
  infinitypay_webhook_secret text,
  updated_at timestamptz not null default now()
);

create table if not exists public.manual_payment_links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null default 'Pagamento manual',
  price numeric not null,
  type public.order_type not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists public.manual_payment_requests (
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

insert into public.provider_configs (id) values (1) on conflict (id) do nothing;

alter table public.provider_configs enable row level security;
alter table public.manual_payment_links enable row level security;
alter table public.manual_payment_requests enable row level security;

create index if not exists manual_payment_links_code_idx on public.manual_payment_links(code);
create index if not exists manual_payment_requests_status_idx on public.manual_payment_requests(status, created_at desc);
