
-- Expand prof_cursos
ALTER TABLE public.prof_cursos
  ADD COLUMN IF NOT EXISTS valor_mensalidade numeric(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_matricula numeric(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS parcelas_padrao integer DEFAULT 12,
  ADD COLUMN IF NOT EXISTS dia_vencimento integer DEFAULT 10,
  ADD COLUMN IF NOT EXISTS dias_semana integer[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS horario_inicio time,
  ADD COLUMN IF NOT EXISTS horario_fim time,
  ADD COLUMN IF NOT EXISTS carga_horaria_aula numeric(5,2) DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Expand prof_alunos
ALTER TABLE public.prof_alunos
  ADD COLUMN IF NOT EXISTS data_inicio date DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS data_nascimento date,
  ADD COLUMN IF NOT EXISTS endereco text,
  ADD COLUMN IF NOT EXISTS responsavel_nome text,
  ADD COLUMN IF NOT EXISTS responsavel_cpf text,
  ADD COLUMN IF NOT EXISTS responsavel_telefone text,
  ADD COLUMN IF NOT EXISTS desconto_percentual numeric(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS plano_pagamento text DEFAULT 'parcelado',
  ADD COLUMN IF NOT EXISTS observacoes text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- prof_turmas
CREATE TABLE IF NOT EXISTS public.prof_turmas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  curso_id uuid NOT NULL REFERENCES public.prof_cursos(id) ON DELETE CASCADE,
  nome text NOT NULL,
  dias_semana integer[] NOT NULL DEFAULT '{}',
  horario_inicio time,
  horario_fim time,
  vagas integer DEFAULT 20,
  professor_id uuid,
  data_inicio date,
  status text NOT NULL DEFAULT 'ativa',
  aula_atual integer DEFAULT 0,
  total_aulas integer DEFAULT 0,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- prof_turma_alunos
CREATE TABLE IF NOT EXISTS public.prof_turma_alunos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.prof_turmas(id) ON DELETE CASCADE,
  aluno_id uuid NOT NULL REFERENCES public.prof_alunos(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'ativo',
  data_entrada date NOT NULL DEFAULT CURRENT_DATE,
  data_saida date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(turma_id, aluno_id)
);

-- prof_turma_aulas
CREATE TABLE IF NOT EXISTS public.prof_turma_aulas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.prof_turmas(id) ON DELETE CASCADE,
  semana integer NOT NULL,
  data_aula date NOT NULL,
  status text NOT NULL DEFAULT 'agendada',
  topico text,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_prof_turma_aulas_turma ON public.prof_turma_aulas(turma_id, data_aula);

-- prof_presencas
CREATE TABLE IF NOT EXISTS public.prof_presencas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.prof_turmas(id) ON DELETE CASCADE,
  aluno_id uuid NOT NULL REFERENCES public.prof_alunos(id) ON DELETE CASCADE,
  data_aula date NOT NULL,
  status text NOT NULL DEFAULT 'presente',
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(turma_id, aluno_id, data_aula)
);
CREATE INDEX IF NOT EXISTS idx_prof_presencas_aluno ON public.prof_presencas(aluno_id, data_aula);

-- prof_receitas
CREATE TABLE IF NOT EXISTS public.prof_receitas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  aluno_id uuid REFERENCES public.prof_alunos(id) ON DELETE SET NULL,
  tipo text NOT NULL DEFAULT 'mensalidade',
  descricao text NOT NULL,
  valor numeric(10,2) NOT NULL DEFAULT 0,
  valor_pago numeric(10,2) DEFAULT 0,
  desconto numeric(10,2) DEFAULT 0,
  juros numeric(10,2) DEFAULT 0,
  data_vencimento date NOT NULL,
  data_pagamento date,
  pago boolean NOT NULL DEFAULT false,
  cancelado boolean NOT NULL DEFAULT false,
  forma_pagamento text,
  parcela_atual integer,
  total_parcelas integer,
  mes_referencia integer,
  ano_referencia integer,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_prof_receitas_escola ON public.prof_receitas(escola_id, data_vencimento);
CREATE INDEX IF NOT EXISTS idx_prof_receitas_aluno ON public.prof_receitas(aluno_id);

-- prof_despesas
CREATE TABLE IF NOT EXISTS public.prof_despesas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  descricao text NOT NULL,
  categoria text,
  favorecido text,
  valor numeric(10,2) NOT NULL DEFAULT 0,
  valor_pago numeric(10,2) DEFAULT 0,
  desconto numeric(10,2) DEFAULT 0,
  juros numeric(10,2) DEFAULT 0,
  data_vencimento date NOT NULL,
  data_pagamento date,
  pago boolean NOT NULL DEFAULT false,
  cancelado boolean NOT NULL DEFAULT false,
  forma_pagamento text,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_prof_despesas_escola ON public.prof_despesas(escola_id, data_vencimento);

-- Enable RLS
ALTER TABLE public.prof_turmas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prof_turma_alunos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prof_turma_aulas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prof_presencas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prof_receitas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prof_despesas ENABLE ROW LEVEL SECURITY;

-- Policies prof_turmas
CREATE POLICY "Admins full access prof_turmas" ON public.prof_turmas
  FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY "Users access own escola prof_turmas" ON public.prof_turmas
  FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Policies prof_turma_alunos (via turma)
CREATE POLICY "Admins full access prof_turma_alunos" ON public.prof_turma_alunos
  FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY "Users access prof_turma_alunos via turma" ON public.prof_turma_alunos
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.prof_turmas t WHERE t.id = prof_turma_alunos.turma_id AND user_has_escola_access(auth.uid(), t.escola_id))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.prof_turmas t WHERE t.id = prof_turma_alunos.turma_id AND user_has_escola_access(auth.uid(), t.escola_id))
  );

-- Policies prof_turma_aulas
CREATE POLICY "Admins full access prof_turma_aulas" ON public.prof_turma_aulas
  FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY "Users access prof_turma_aulas via turma" ON public.prof_turma_aulas
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.prof_turmas t WHERE t.id = prof_turma_aulas.turma_id AND user_has_escola_access(auth.uid(), t.escola_id))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.prof_turmas t WHERE t.id = prof_turma_aulas.turma_id AND user_has_escola_access(auth.uid(), t.escola_id))
  );

-- Policies prof_presencas
CREATE POLICY "Admins full access prof_presencas" ON public.prof_presencas
  FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY "Users access prof_presencas via turma" ON public.prof_presencas
  FOR ALL TO authenticated USING (
    EXISTS (SELECT 1 FROM public.prof_turmas t WHERE t.id = prof_presencas.turma_id AND user_has_escola_access(auth.uid(), t.escola_id))
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM public.prof_turmas t WHERE t.id = prof_presencas.turma_id AND user_has_escola_access(auth.uid(), t.escola_id))
  );

-- Policies prof_receitas
CREATE POLICY "Admins full access prof_receitas" ON public.prof_receitas
  FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY "Users access own escola prof_receitas" ON public.prof_receitas
  FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Policies prof_despesas
CREATE POLICY "Admins full access prof_despesas" ON public.prof_despesas
  FOR ALL TO authenticated USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE POLICY "Users access own escola prof_despesas" ON public.prof_despesas
  FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Triggers updated_at
CREATE TRIGGER trg_prof_cursos_updated BEFORE UPDATE ON public.prof_cursos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_prof_alunos_updated BEFORE UPDATE ON public.prof_alunos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_prof_turmas_updated BEFORE UPDATE ON public.prof_turmas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_prof_turma_aulas_updated BEFORE UPDATE ON public.prof_turma_aulas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_prof_receitas_updated BEFORE UPDATE ON public.prof_receitas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_prof_despesas_updated BEFORE UPDATE ON public.prof_despesas FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
