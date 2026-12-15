-- Produto Aplicativo (APK): arquivo enviado pelo painel admin + nome, preço e chave de exibição.
CREATE TABLE IF NOT EXISTS public.app_base (
  id integer PRIMARY KEY DEFAULT 1,
  file_name text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT 'Aplicativo',
  size bigint NOT NULL DEFAULT 0,
  chunks integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- O APK é guardado em partes (base64) para suportar arquivos grandes (~70 MB).
CREATE TABLE IF NOT EXISTS public.app_base_chunks (
  idx integer PRIMARY KEY,
  data_b64 text NOT NULL
);

ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS enable_app boolean NOT NULL DEFAULT false;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS price_app numeric NOT NULL DEFAULT 0;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS app_name text NOT NULL DEFAULT 'Aplicativo';

-- Acesso somente pelo servidor (service role): o arquivo não pode ser lido direto por visitantes.
ALTER TABLE public.app_base ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_base_chunks ENABLE ROW LEVEL SECURITY;
