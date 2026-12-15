ALTER TABLE public.config_stock ADD COLUMN IF NOT EXISTS reuse_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.config_stock ADD COLUMN IF NOT EXISTS returned_at timestamptz;
ALTER TABLE public.audio_stock ADD COLUMN IF NOT EXISTS reuse_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.audio_stock ADD COLUMN IF NOT EXISTS returned_at timestamptz;
