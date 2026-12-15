ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS price_audio numeric NOT NULL DEFAULT 9.90;
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_type_check;
