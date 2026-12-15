-- Liga/desliga a exibição do aviso de atacado e dos preços com desconto na tela inicial.
ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS wholesale_display boolean NOT NULL DEFAULT true;
