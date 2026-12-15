ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS reuse_expires_at timestamptz;
