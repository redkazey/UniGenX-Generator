create extension if not exists pgcrypto with schema extensions;

-- Credenciais iniciais apenas como hashes bcrypt (12 rounds). O texto puro não é salvo no banco.
insert into public.admins (password_hash, pin_hash)
select
  extensions.crypt('admin@redkazey123', extensions.gen_salt('bf', 12)),
  extensions.crypt('1289', extensions.gen_salt('bf', 12))
where not exists (select 1 from public.admins);
