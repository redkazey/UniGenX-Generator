-- Loja aberta/fechada e número de estoque exibido aos clientes (o estoque real não muda).
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS store_open boolean NOT NULL DEFAULT true;
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS stock_display integer NOT NULL DEFAULT 0;
