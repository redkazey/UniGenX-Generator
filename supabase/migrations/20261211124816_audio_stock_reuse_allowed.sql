ALTER TABLE public.audio_stock ADD COLUMN IF NOT EXISTS reuse_allowed boolean NOT NULL DEFAULT true;
