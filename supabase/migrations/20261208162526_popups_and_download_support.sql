-- Popups multiplos da home (ate 6) e aviso de suporte da pagina de download
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS popups jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS download_support_text text;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS download_support_active boolean NOT NULL DEFAULT true;
