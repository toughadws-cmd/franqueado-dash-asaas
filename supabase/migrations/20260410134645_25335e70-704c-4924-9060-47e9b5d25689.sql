
CREATE TABLE public.feedback_pedagogico (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id UUID NOT NULL REFERENCES public.escolas(id),
  aluno_id UUID NOT NULL REFERENCES public.alunos(id),
  professor_id UUID NOT NULL,
  descricao TEXT NOT NULL,
  data_ocorrencia DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'novo',
  lido_por UUID,
  lido_at TIMESTAMPTZ,
  resolvido_por UUID,
  resolvido_at TIMESTAMPTZ,
  detalhes_resolucao TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.feedback_pedagogico ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Professors can insert own feedbacks"
  ON public.feedback_pedagogico FOR INSERT TO authenticated
  WITH CHECK (professor_id = auth.uid());

CREATE POLICY "Users can view feedbacks by escola"
  ON public.feedback_pedagogico FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.user_has_escola_access(auth.uid(), escola_id)
  );

CREATE POLICY "Coord admin franqueado can update feedbacks"
  ON public.feedback_pedagogico FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR (public.user_has_escola_access(auth.uid(), escola_id)
        AND (public.has_role(auth.uid(), 'coordenador_pedagogico')
             OR public.has_role(auth.uid(), 'franqueado')))
  );

CREATE INDEX idx_feedback_pedagogico_escola ON public.feedback_pedagogico(escola_id);
CREATE INDEX idx_feedback_pedagogico_aluno ON public.feedback_pedagogico(aluno_id);
CREATE INDEX idx_feedback_pedagogico_professor ON public.feedback_pedagogico(professor_id);
CREATE INDEX idx_feedback_pedagogico_status ON public.feedback_pedagogico(status);
