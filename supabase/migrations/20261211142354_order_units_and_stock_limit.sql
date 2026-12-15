-- Limite de unidades por compra para produtos de estoque (Master, google.wav upado, aplicativo) e contagem de downloads por pedido.
ALTER TABLE settings ADD COLUMN IF NOT EXISTS max_stock_quantity integer NOT NULL DEFAULT 2;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS units integer NOT NULL DEFAULT 1;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS downloads_left integer;
