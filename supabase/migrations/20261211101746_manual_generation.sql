-- Liberação da geração manual (MAC manual, sorteio, serial manual, pasta, canal e user_id).
-- Começa bloqueada: o admin liga no painel.
ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS manual_generation boolean NOT NULL DEFAULT false;
