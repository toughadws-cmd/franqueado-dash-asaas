
-- 1. Add 'pedagogico' to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'pedagogico';

-- 2. Enums for aluno status, turma status, reposicao status
CREATE TYPE public.aluno_status AS ENUM ('ativo', 'trancado', 'cancelado');
CREATE TYPE public.turma_status AS ENUM ('aberta', 'finalizada');
CREATE TYPE public.reposicao_status AS ENUM ('pendente', 'realizada', 'cancelada');
CREATE TYPE public.aluno_genero AS ENUM ('M', 'F', 'Outro');

-- 3. ped_cursos
CREATE TABLE public.ped_cursos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL UNIQUE,
  cor text NOT NULL DEFAULT '#6366f1',
  faixa_etaria_min integer DEFAULT 0,
  faixa_etaria_max integer DEFAULT 99,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ped_cursos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access ped_cursos" ON public.ped_cursos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view ped_cursos" ON public.ped_cursos FOR SELECT TO authenticated USING (true);

-- 4. ped_livros
CREATE TABLE public.ped_livros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  curso_id uuid NOT NULL REFERENCES public.ped_cursos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  total_aulas integer NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ped_livros ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access ped_livros" ON public.ped_livros FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view ped_livros" ON public.ped_livros FOR SELECT TO authenticated USING (true);

-- 5. ped_unidades
CREATE TABLE public.ped_unidades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  livro_id uuid NOT NULL REFERENCES public.ped_livros(id) ON DELETE CASCADE,
  nome text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ped_unidades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access ped_unidades" ON public.ped_unidades FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view ped_unidades" ON public.ped_unidades FOR SELECT TO authenticated USING (true);

-- 6. ped_aulas
CREATE TABLE public.ped_aulas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unidade_id uuid NOT NULL REFERENCES public.ped_unidades(id) ON DELETE CASCADE,
  nome text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ped_aulas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access ped_aulas" ON public.ped_aulas FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view ped_aulas" ON public.ped_aulas FOR SELECT TO authenticated USING (true);

-- 7. alunos
CREATE TABLE public.alunos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  data_nascimento date,
  genero public.aluno_genero DEFAULT 'Outro',
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  curso_id uuid REFERENCES public.ped_cursos(id),
  status public.aluno_status NOT NULL DEFAULT 'ativo',
  data_ingresso date NOT NULL DEFAULT CURRENT_DATE,
  data_trancamento date,
  data_cancelamento date,
  data_renovacao date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.alunos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access alunos" ON public.alunos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage alunos" ON public.alunos FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- 8. turmas
CREATE TABLE public.turmas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  curso_id uuid REFERENCES public.ped_cursos(id),
  livro_id uuid REFERENCES public.ped_livros(id),
  professor_id uuid,
  aula_atual integer NOT NULL DEFAULT 0,
  status public.turma_status NOT NULL DEFAULT 'aberta',
  horario text,
  dias_semana text,
  max_alunos integer DEFAULT 12,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.turmas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access turmas" ON public.turmas FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage turmas" ON public.turmas FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- 9. turma_alunos
CREATE TABLE public.turma_alunos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.turmas(id) ON DELETE CASCADE,
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(turma_id, aluno_id)
);
ALTER TABLE public.turma_alunos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access turma_alunos" ON public.turma_alunos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage turma_alunos" ON public.turma_alunos FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.turmas t WHERE t.id = turma_id AND user_has_escola_access(auth.uid(), t.escola_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.turmas t WHERE t.id = turma_id AND user_has_escola_access(auth.uid(), t.escola_id)));

-- 10. presencas
CREATE TABLE public.presencas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.turmas(id) ON DELETE CASCADE,
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  data_aula date NOT NULL DEFAULT CURRENT_DATE,
  presente boolean NOT NULL DEFAULT true,
  registrado_por uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.presencas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access presencas" ON public.presencas FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage presencas" ON public.presencas FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.turmas t WHERE t.id = turma_id AND user_has_escola_access(auth.uid(), t.escola_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.turmas t WHERE t.id = turma_id AND user_has_escola_access(auth.uid(), t.escola_id)));

-- 11. reposicoes
CREATE TABLE public.reposicoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  turma_original_id uuid NOT NULL REFERENCES public.turmas(id),
  turma_reposicao_id uuid REFERENCES public.turmas(id),
  escola_id uuid NOT NULL REFERENCES public.escolas(id),
  data_reposicao date,
  status public.reposicao_status NOT NULL DEFAULT 'pendente',
  motivo text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.reposicoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access reposicoes" ON public.reposicoes FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage reposicoes" ON public.reposicoes FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Seed default courses
INSERT INTO public.ped_cursos (nome, cor, faixa_etaria_min, faixa_etaria_max) VALUES
  ('Kids', '#f97316', 1, 6),
  ('Adventure', '#22c55e', 7, 10),
  ('Connect', '#3b82f6', 11, 14),
  ('Discover', '#8b5cf6', 15, 99),
  ('Explore', '#ec4899', 7, 14),
  ('Infinity', '#eab308', 15, 99),
  ('Espanhol', '#ef4444', 7, 99);
