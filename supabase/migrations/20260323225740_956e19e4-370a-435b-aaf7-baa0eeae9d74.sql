
-- Add data_nascimento and data_admissao to profiles
ALTER TABLE public.profiles ADD COLUMN data_nascimento date;
ALTER TABLE public.profiles ADD COLUMN data_admissao date;

-- Create turma_aula_feedback table
CREATE TABLE public.turma_aula_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.turmas(id) ON DELETE CASCADE,
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  aula_numero integer NOT NULL,
  nota numeric,
  feedback text,
  created_by uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(turma_id, aluno_id, aula_numero)
);

ALTER TABLE public.turma_aula_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access turma_aula_feedback"
  ON public.turma_aula_feedback FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Escola users can manage turma_aula_feedback"
  ON public.turma_aula_feedback FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM turmas t WHERE t.id = turma_aula_feedback.turma_id AND user_has_escola_access(auth.uid(), t.escola_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM turmas t WHERE t.id = turma_aula_feedback.turma_id AND user_has_escola_access(auth.uid(), t.escola_id)
  ));

CREATE TRIGGER update_turma_aula_feedback_updated_at
  BEFORE UPDATE ON public.turma_aula_feedback
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
