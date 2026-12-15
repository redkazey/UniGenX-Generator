ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS enable_config boolean NOT NULL DEFAULT true;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS enable_zip boolean NOT NULL DEFAULT true;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS enable_audio boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.audio_base (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  file_name text NOT NULL DEFAULT 'google_base.wav',
  size integer NOT NULL DEFAULT 0,
  data_b64 text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audio_base ENABLE ROW LEVEL SECURITY;
