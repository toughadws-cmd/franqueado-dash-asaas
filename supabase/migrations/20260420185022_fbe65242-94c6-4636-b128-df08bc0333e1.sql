ALTER TABLE public.feedback_pedagogico
  ADD COLUMN IF NOT EXISTS step_aula smallint;

CREATE INDEX IF NOT EXISTS idx_feedback_ped_step
  ON public.feedback_pedagogico(turma_id, step_aula);