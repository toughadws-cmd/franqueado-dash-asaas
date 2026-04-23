
-- Enum for receita tipo
CREATE TYPE public.receita_tipo AS ENUM ('mensalidade', 'material', 'taxa_matricula', 'cantina', 'multa_rescisao', 'reposicao', 'outro');

-- Enum for despesa tipo
CREATE TYPE public.despesa_tipo AS ENUM ('fixa', 'variavel', 'folha_pagamento', 'marketing');

-- Receitas table
CREATE TABLE public.receitas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  aluno_id uuid REFERENCES public.alunos(id) ON DELETE SET NULL,
  tipo receita_tipo NOT NULL DEFAULT 'outro',
  nome_tipo_custom text,
  valor numeric NOT NULL DEFAULT 0,
  data_vencimento date NOT NULL,
  data_pagamento date,
  pago boolean NOT NULL DEFAULT false,
  mes_referencia integer NOT NULL,
  ano_referencia integer NOT NULL,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.receitas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access receitas" ON public.receitas FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users can manage receitas" ON public.receitas FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Despesas table
CREATE TABLE public.despesas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  tipo despesa_tipo NOT NULL DEFAULT 'variavel',
  nome text NOT NULL,
  valor numeric NOT NULL DEFAULT 0,
  parcela_atual integer,
  total_parcelas integer,
  recorrente boolean NOT NULL DEFAULT false,
  data_vencimento date NOT NULL,
  data_pagamento date,
  pago boolean NOT NULL DEFAULT false,
  mes_referencia integer NOT NULL,
  ano_referencia integer NOT NULL,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.despesas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access despesas" ON public.despesas FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users can manage despesas" ON public.despesas FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Estoque de livros
CREATE TABLE public.estoque_livros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  livro_id uuid NOT NULL REFERENCES public.ped_livros(id) ON DELETE CASCADE,
  quantidade integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(escola_id, livro_id)
);

ALTER TABLE public.estoque_livros ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access estoque_livros" ON public.estoque_livros FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users can manage estoque_livros" ON public.estoque_livros FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Categorias de receita
CREATE TABLE public.categorias_receita (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.categorias_receita ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access categorias_receita" ON public.categorias_receita FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users can manage categorias_receita" ON public.categorias_receita FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Categorias de despesa
CREATE TABLE public.categorias_despesa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  tipo despesa_tipo NOT NULL DEFAULT 'variavel',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.categorias_despesa ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access categorias_despesa" ON public.categorias_despesa FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users can manage categorias_despesa" ON public.categorias_despesa FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));
