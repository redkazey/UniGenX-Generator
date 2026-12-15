ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS banner_font_size integer NOT NULL DEFAULT 13;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS banner_speed integer NOT NULL DEFAULT 3;
