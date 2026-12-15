ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS config_stock_display integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS config_stock_reuse_seconds integer NOT NULL DEFAULT 600;
