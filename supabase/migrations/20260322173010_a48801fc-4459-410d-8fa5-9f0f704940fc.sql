
-- Enums
CREATE TYPE public.plano_tipo AS ENUM ('mensalidade_material', 'all_inclusive');
CREATE TYPE public.contrato_status AS ENUM ('ativo', 'finalizado', 'cancelado');

-- Planos e Preços
CREATE TABLE public.planos_precos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  tipo plano_tipo NOT NULL DEFAULT 'mensalidade_material',
  valor_mensalidade numeric,
  valor_material numeric,
  valor_parcela_unica numeric,
  quantidade_parcelas integer NOT NULL DEFAULT 1,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.planos_precos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access planos_precos" ON public.planos_precos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage planos_precos" ON public.planos_precos FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Contrato Templates
CREATE TABLE public.contrato_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  conteudo text NOT NULL DEFAULT '',
  clausulas jsonb NOT NULL DEFAULT '[]'::jsonb,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.contrato_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access contrato_templates" ON public.contrato_templates FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage contrato_templates" ON public.contrato_templates FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Contratos
CREATE TABLE public.contratos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  plano_id uuid REFERENCES public.planos_precos(id),
  turma_id uuid REFERENCES public.turmas(id),
  template_id uuid REFERENCES public.contrato_templates(id),
  valor_mensalidade numeric NOT NULL DEFAULT 0,
  valor_material numeric NOT NULL DEFAULT 0,
  taxa_matricula numeric NOT NULL DEFAULT 0,
  quantidade_parcelas integer NOT NULL DEFAULT 1,
  data_inicio date NOT NULL DEFAULT CURRENT_DATE,
  data_fim date,
  status contrato_status NOT NULL DEFAULT 'ativo',
  contrato_pdf_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.contratos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access contratos" ON public.contratos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage contratos" ON public.contratos FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Alter alunos
ALTER TABLE public.alunos ADD COLUMN IF NOT EXISTS cpf text;
ALTER TABLE public.alunos ADD COLUMN IF NOT EXISTS rg text;
ALTER TABLE public.alunos ADD COLUMN IF NOT EXISTS responsavel_nome text;
ALTER TABLE public.alunos ADD COLUMN IF NOT EXISTS responsavel_cpf text;
ALTER TABLE public.alunos ADD COLUMN IF NOT EXISTS responsavel_telefone text;
ALTER TABLE public.alunos ADD COLUMN IF NOT EXISTS disponibilidade_dias text;
ALTER TABLE public.alunos ADD COLUMN IF NOT EXISTS aguardando_turma boolean DEFAULT false;
ALTER TABLE public.alunos ADD COLUMN IF NOT EXISTS matricula_origem text;

-- Storage bucket for contract PDFs
INSERT INTO storage.buckets (id, name, public) VALUES ('contratos', 'contratos', false) ON CONFLICT DO NOTHING;
CREATE POLICY "Escola users can upload contratos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'contratos');
CREATE POLICY "Escola users can view contratos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'contratos');
