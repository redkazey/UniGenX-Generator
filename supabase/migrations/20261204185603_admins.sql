create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  password_hash text not null,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

-- RLS ligada sem policies: só o backend (service role) acessa.
alter table public.admins enable row level security;
