ALTER TABLE public.turma_aulas ADD COLUMN IF NOT EXISTS semana_numero integer;
UPDATE public.turma_aulas SET semana_numero = step_numero WHERE semana_numero IS NULL;
ALTER TABLE public.turma_aulas ALTER COLUMN semana_numero SET NOT NULL;