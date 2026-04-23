
-- Table to store which steps are exams per book
CREATE TABLE public.ped_livro_provas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  livro_id uuid NOT NULL REFERENCES public.ped_livros(id) ON DELETE CASCADE,
  step_numero integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(livro_id, step_numero)
);

ALTER TABLE public.ped_livro_provas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access ped_livro_provas"
  ON public.ped_livro_provas FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can view ped_livro_provas"
  ON public.ped_livro_provas FOR SELECT TO authenticated
  USING (true);

-- Table to track pending exam grades
CREATE TABLE public.provas_pendentes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.turmas(id) ON DELETE CASCADE,
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  livro_id uuid NOT NULL REFERENCES public.ped_livros(id) ON DELETE CASCADE,
  step_numero integer NOT NULL,
  nota numeric,
  corrigido boolean NOT NULL DEFAULT false,
  corrigido_por uuid,
  corrigido_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(turma_id, aluno_id, step_numero)
);

ALTER TABLE public.provas_pendentes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access provas_pendentes"
  ON public.provas_pendentes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users can manage provas_pendentes"
  ON public.provas_pendentes FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.turmas t
    WHERE t.id = provas_pendentes.turma_id
    AND public.user_has_escola_access(auth.uid(), t.escola_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.turmas t
    WHERE t.id = provas_pendentes.turma_id
    AND public.user_has_escola_access(auth.uid(), t.escola_id)
  ));
