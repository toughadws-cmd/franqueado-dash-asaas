-- Fix curso generated column with correct age ranges
ALTER TABLE public.agendamentos DROP COLUMN IF EXISTS curso;
ALTER TABLE public.agendamentos ADD COLUMN curso text GENERATED ALWAYS AS (
  CASE
    WHEN idade IS NULL THEN NULL
    WHEN idade <= 8 THEN 'Kids'
    WHEN idade BETWEEN 9 AND 10 THEN 'Adventure'
    WHEN idade BETWEEN 11 AND 14 THEN 'Connect'
    ELSE 'Discover'
  END
) STORED;

-- Add follow-up fields
ALTER TABLE public.agendamentos
  ADD COLUMN IF NOT EXISTS followup_notas text,
  ADD COLUMN IF NOT EXISTS preco_mensalidade_informado numeric,
  ADD COLUMN IF NOT EXISTS preco_material_informado numeric,
  ADD COLUMN IF NOT EXISTS taxa_matricula_informada numeric,
  ADD COLUMN IF NOT EXISTS motivo_perda text,
  ADD COLUMN IF NOT EXISTS matricula_id uuid;