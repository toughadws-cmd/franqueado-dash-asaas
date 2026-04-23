
-- Cursos profissionalizantes
CREATE TABLE public.prof_cursos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  descricao text,
  carga_horaria integer,
  ativo boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.prof_cursos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access prof_cursos" ON public.prof_cursos
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users access own escola prof_cursos" ON public.prof_cursos
  FOR ALL TO authenticated
  USING (public.user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (public.user_has_escola_access(auth.uid(), escola_id));

-- Materiais vinculados ao curso
CREATE TABLE public.prof_materiais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  curso_id uuid NOT NULL REFERENCES public.prof_cursos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  ordem integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.prof_materiais ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access prof_materiais" ON public.prof_materiais
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users access prof_materiais via curso" ON public.prof_materiais
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.prof_cursos pc
      WHERE pc.id = curso_id
        AND public.user_has_escola_access(auth.uid(), pc.escola_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.prof_cursos pc
      WHERE pc.id = curso_id
        AND public.user_has_escola_access(auth.uid(), pc.escola_id)
    )
  );

-- Alunos profissionalizantes
CREATE TABLE public.prof_alunos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  curso_id uuid NOT NULL REFERENCES public.prof_cursos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  cpf text,
  telefone text,
  email text,
  status text DEFAULT 'ativo',
  data_ingresso date DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.prof_alunos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access prof_alunos" ON public.prof_alunos
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users access own escola prof_alunos" ON public.prof_alunos
  FOR ALL TO authenticated
  USING (public.user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (public.user_has_escola_access(auth.uid(), escola_id));
