ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS reused_at timestamptz;
