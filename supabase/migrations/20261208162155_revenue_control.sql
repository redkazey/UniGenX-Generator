-- Controle de receita exibida no painel admin
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS revenue_mode text NOT NULL DEFAULT 'auto';
ALTER TABLE public.settings ADD COLUMN IF NOT EXISTS revenue_manual numeric NOT NULL DEFAULT 0;
