-- Produto cache.config.xml: disponibilidade e preço próprios
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS enable_xml boolean NOT NULL DEFAULT true;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS price_xml numeric NOT NULL DEFAULT 14.90;
