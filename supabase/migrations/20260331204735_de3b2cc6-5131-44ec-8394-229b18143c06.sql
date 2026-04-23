
-- 1. Reposições: add attendance tracking
ALTER TABLE public.reposicoes ADD COLUMN IF NOT EXISTS presente boolean;

-- 2. Receitas: add installment number, interest and discount
ALTER TABLE public.receitas ADD COLUMN IF NOT EXISTS parcela_atual integer;
ALTER TABLE public.receitas ADD COLUMN IF NOT EXISTS juros numeric DEFAULT 0;
ALTER TABLE public.receitas ADD COLUMN IF NOT EXISTS desconto numeric DEFAULT 0;

-- 3. Despesas: add interest, discount and recurring frequency
ALTER TABLE public.despesas ADD COLUMN IF NOT EXISTS juros numeric DEFAULT 0;
ALTER TABLE public.despesas ADD COLUMN IF NOT EXISTS desconto numeric DEFAULT 0;
ALTER TABLE public.despesas ADD COLUMN IF NOT EXISTS frequencia_recorrencia text;
