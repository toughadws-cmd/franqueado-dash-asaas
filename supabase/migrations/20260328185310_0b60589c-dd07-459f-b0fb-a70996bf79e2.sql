ALTER TABLE public.reposicoes 
  ADD COLUMN IF NOT EXISTS data_falta date,
  ADD COLUMN IF NOT EXISTS step_faltou integer,
  ADD COLUMN IF NOT EXISTS horario_reposicao text,
  ADD COLUMN IF NOT EXISTS professor_reposicao_id uuid;