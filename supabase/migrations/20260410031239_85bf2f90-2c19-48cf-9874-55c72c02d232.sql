
CREATE TABLE public.aluno_materiais_override (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aluno_id UUID NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  escola_id UUID NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  livro_nome TEXT NOT NULL,
  valor NUMERIC NOT NULL DEFAULT 0,
  estimativa_mes TEXT,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.aluno_materiais_override ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage overrides for their schools"
  ON public.aluno_materiais_override FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR public.user_has_escola_access(auth.uid(), escola_id)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin') OR public.user_has_escola_access(auth.uid(), escola_id)
  );
