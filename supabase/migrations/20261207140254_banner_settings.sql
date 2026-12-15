alter table public.settings add column if not exists banner_text text not null default '';
alter table public.settings add column if not exists banner_link text not null default '';
alter table public.settings add column if not exists banner_active boolean not null default false;
