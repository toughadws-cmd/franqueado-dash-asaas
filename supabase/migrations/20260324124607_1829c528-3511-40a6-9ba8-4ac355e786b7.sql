
-- 1. Add turma_anterior_id and observacoes to turmas
ALTER TABLE public.turmas ADD COLUMN IF NOT EXISTS turma_anterior_id uuid REFERENCES public.turmas(id);
ALTER TABLE public.turmas ADD COLUMN IF NOT EXISTS observacoes text;

-- 2. Create turma_aulas table
CREATE TABLE IF NOT EXISTS public.turma_aulas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  turma_id uuid NOT NULL REFERENCES public.turmas(id) ON DELETE CASCADE,
  step_numero integer NOT NULL,
  data_prevista date NOT NULL,
  data_realizada date,
  status text NOT NULL DEFAULT 'agendada',
  motivo_cancelamento text,
  aula_reagendada_id uuid REFERENCES public.turma_aulas(id),
  feedback text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(turma_id, step_numero)
);

ALTER TABLE public.turma_aulas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access turma_aulas" ON public.turma_aulas
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Escola users can manage turma_aulas" ON public.turma_aulas
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM turmas t WHERE t.id = turma_aulas.turma_id AND user_has_escola_access(auth.uid(), t.escola_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM turmas t WHERE t.id = turma_aulas.turma_id AND user_has_escola_access(auth.uid(), t.escola_id)));

-- 3. Expand turma_alunos
ALTER TABLE public.turma_alunos ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ativo';
ALTER TABLE public.turma_alunos ADD COLUMN IF NOT EXISTS data_entrada date DEFAULT CURRENT_DATE;
ALTER TABLE public.turma_alunos ADD COLUMN IF NOT EXISTS data_saida date;
ALTER TABLE public.turma_alunos ADD COLUMN IF NOT EXISTS motivo_saida text;
ALTER TABLE public.turma_alunos ADD COLUMN IF NOT EXISTS livro_id uuid REFERENCES public.ped_livros(id);
ALTER TABLE public.turma_alunos ADD COLUMN IF NOT EXISTS step_entrada integer;

-- 4. Expand presencas
ALTER TABLE public.presencas ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'presente';
ALTER TABLE public.presencas ADD COLUMN IF NOT EXISTS observacao text;

-- 5. Migrate existing presenca data
UPDATE public.presencas SET tipo = 'presente' WHERE presente = true AND tipo = 'presente';
UPDATE public.presencas SET tipo = 'falta' WHERE presente = false AND tipo = 'presente';

-- 6. Migrate turma status: aberta -> ativa (we keep enum as-is and handle in code for now)
