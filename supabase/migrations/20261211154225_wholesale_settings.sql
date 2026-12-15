ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS wholesale_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS wholesale_min integer NOT NULL DEFAULT 10;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS wholesale_percent numeric NOT NULL DEFAULT 30;
