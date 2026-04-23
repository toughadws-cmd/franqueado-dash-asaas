
ALTER TABLE public.turma_aulas ALTER COLUMN turma_id DROP NOT NULL;

ALTER TABLE public.turma_aulas ADD COLUMN IF NOT EXISTS professor_override_id uuid;

ALTER TABLE public.turma_aulas ADD COLUMN IF NOT EXISTS step_override integer;
