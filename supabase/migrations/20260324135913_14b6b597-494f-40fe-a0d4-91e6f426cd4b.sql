
-- Create feedback_administrativo table
CREATE TABLE public.feedback_administrativo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id),
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  criado_por uuid NOT NULL,
  descricao text NOT NULL,
  status text NOT NULL DEFAULT 'em_aberto',
  detalhes_resolucao text,
  resolvido_at timestamptz,
  resolvido_por uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.feedback_administrativo ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access feedback_administrativo"
  ON public.feedback_administrativo FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Escola users can manage feedback_administrativo"
  ON public.feedback_administrativo FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));
