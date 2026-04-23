
ALTER TABLE public.feedback_pedagogico
  ADD COLUMN turma_id uuid REFERENCES public.turmas(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_feedback_ped_turma
  ON public.feedback_pedagogico(turma_id);

CREATE INDEX IF NOT EXISTS idx_feedback_ped_professor
  ON public.feedback_pedagogico(professor_id);

CREATE INDEX IF NOT EXISTS idx_feedback_ped_aluno
  ON public.feedback_pedagogico(aluno_id);
