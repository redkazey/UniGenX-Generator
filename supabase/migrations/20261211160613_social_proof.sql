-- Prova social: aviso de pessoas querendo o mesmo produto e visitantes em tempo real.
ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS social_proof_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS social_proof_mode text NOT NULL DEFAULT 'auto',
  ADD COLUMN IF NOT EXISTS social_proof_min integer NOT NULL DEFAULT 9,
  ADD COLUMN IF NOT EXISTS social_proof_max integer NOT NULL DEFAULT 27,
  ADD COLUMN IF NOT EXISTS social_proof_value integer NOT NULL DEFAULT 14,
  ADD COLUMN IF NOT EXISTS visitors_mode text NOT NULL DEFAULT 'off',
  ADD COLUMN IF NOT EXISTS visitors_min integer NOT NULL DEFAULT 18,
  ADD COLUMN IF NOT EXISTS visitors_max integer NOT NULL DEFAULT 46;

-- Presença de visitantes: uma linha por sessão com o site aberto (batimento enviado pela tela inicial).
CREATE TABLE IF NOT EXISTS public.site_presence (
  session_id text PRIMARY KEY,
  last_seen timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS site_presence_last_seen_idx ON public.site_presence (last_seen);

-- RLS fica ATIVA: nenhum visitante do site (chave anon) lê nem grava esta tabela.
ALTER TABLE public.site_presence ENABLE ROW LEVEL SECURITY;

-- Policy só para a chave de serviço do servidor, criada apenas se ainda não existir (nenhuma policy é removida).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'site_presence' AND policyname = 'site_presence_service_role'
  ) THEN
    CREATE POLICY "site_presence_service_role" ON public.site_presence
      FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
END $$;
