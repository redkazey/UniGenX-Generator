ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS downloaded_at timestamptz;
