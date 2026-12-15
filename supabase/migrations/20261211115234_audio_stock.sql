CREATE TABLE IF NOT EXISTS public.audio_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  size bigint NOT NULL DEFAULT 0,
  data_b64 text NOT NULL,
  status text NOT NULL DEFAULT 'ready',
  order_id uuid,
  reserved_until timestamptz,
  sold_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audio_stock ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS audio_stock_status_idx ON public.audio_stock (status, created_at);
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS enable_audio_stock boolean NOT NULL DEFAULT false;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS price_audio_stock numeric NOT NULL DEFAULT 0;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS audio_stock_display integer NOT NULL DEFAULT 0;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS audio_reuse_seconds integer NOT NULL DEFAULT 600;
DO $$
DECLARE c record;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid = 'public.orders'::regclass AND contype = 'c' AND (pg_get_constraintdef(oid) ILIKE '%(type = ANY%' OR pg_get_constraintdef(oid) ILIKE '%(type)::text%') LOOP
    EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT %I', c.conname);
  END LOOP;
  BEGIN
    ALTER TABLE public.orders ADD CONSTRAINT orders_type_check CHECK (type IN ('config','zip','audio','xml','app','master','audiostock'));
  EXCEPTION WHEN others THEN NULL;
  END;
END $$;
