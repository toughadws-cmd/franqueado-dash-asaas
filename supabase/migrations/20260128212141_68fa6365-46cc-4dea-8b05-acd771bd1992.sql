-- 1. Criar enum para tipo de desconto
CREATE TYPE public.desconto_tipo AS ENUM ('percentual', 'valor_fixo', 'preco_personalizado');

-- 2. Adicionar colunas na tabela matriculas
ALTER TABLE public.matriculas 
ADD COLUMN IF NOT EXISTS desconto_tipo public.desconto_tipo DEFAULT NULL,
ADD COLUMN IF NOT EXISTS desconto_valor DECIMAL(10,2) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS preco_original DECIMAL(10,2) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS preco_final DECIMAL(10,2) DEFAULT NULL;

-- 3. Adicionar indice para consultas de faturamento
CREATE INDEX IF NOT EXISTS idx_matriculas_preco_final ON public.matriculas(preco_final) WHERE preco_final IS NOT NULL;