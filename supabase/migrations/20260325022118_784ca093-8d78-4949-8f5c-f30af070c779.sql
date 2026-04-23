
-- Empresas
CREATE TABLE public.sf_empresas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  cnpj text,
  email text,
  telefone text,
  endereco text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Empresa-Usuarios (N:N)
CREATE TABLE public.sf_empresa_usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'usuario')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(empresa_id, user_id)
);

-- Clientes
CREATE TABLE public.sf_clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  documento text,
  email text,
  telefone text,
  endereco text,
  external_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Fornecedores
CREATE TABLE public.sf_fornecedores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  documento text,
  email text,
  telefone text,
  endereco text,
  external_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Categorias financeiras
CREATE TABLE public.sf_categorias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('receita', 'despesa')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Produtos/Serviços
CREATE TABLE public.sf_produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  descricao text,
  preco numeric(12,2) NOT NULL DEFAULT 0,
  categoria text,
  ativo boolean NOT NULL DEFAULT true,
  external_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Contas bancárias
CREATE TABLE public.sf_contas_bancarias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  tipo text NOT NULL DEFAULT 'banco' CHECK (tipo IN ('caixa', 'banco')),
  saldo_inicial numeric(12,2) NOT NULL DEFAULT 0,
  saldo_atual numeric(12,2) NOT NULL DEFAULT 0,
  ativa boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Lançamentos financeiros
CREATE TABLE public.sf_lancamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('pagar', 'receber')),
  descricao text NOT NULL,
  valor numeric(12,2) NOT NULL DEFAULT 0,
  data_vencimento date NOT NULL,
  data_pagamento date,
  categoria_id uuid REFERENCES public.sf_categorias(id),
  cliente_id uuid REFERENCES public.sf_clientes(id),
  fornecedor_id uuid REFERENCES public.sf_fornecedores(id),
  conta_id uuid REFERENCES public.sf_contas_bancarias(id),
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'pago', 'vencido')),
  external_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Transferências entre contas
CREATE TABLE public.sf_transferencias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  conta_origem_id uuid NOT NULL REFERENCES public.sf_contas_bancarias(id),
  conta_destino_id uuid NOT NULL REFERENCES public.sf_contas_bancarias(id),
  valor numeric(12,2) NOT NULL,
  data date NOT NULL DEFAULT CURRENT_DATE,
  descricao text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Documentos fiscais (estrutura para futuro)
CREATE TABLE public.sf_documentos_fiscais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  lancamento_id uuid REFERENCES public.sf_lancamentos(id),
  tipo text NOT NULL DEFAULT 'nfe' CHECK (tipo IN ('nfe', 'nfse', 'nfce')),
  status text NOT NULL DEFAULT 'rascunho',
  numero text,
  dados jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Integrações (estrutura para futuro)
CREATE TABLE public.sf_integracoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  nome text NOT NULL,
  tipo text NOT NULL,
  config jsonb DEFAULT '{}'::jsonb,
  ativa boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Webhooks (estrutura para futuro)
CREATE TABLE public.sf_webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES public.sf_empresas(id) ON DELETE CASCADE,
  url text NOT NULL,
  evento text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  secret text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.sf_empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_empresa_usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_fornecedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_contas_bancarias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_lancamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_transferencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_documentos_fiscais ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_integracoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sf_webhooks ENABLE ROW LEVEL SECURITY;

-- RLS: Only admins can access all sf_ tables
CREATE POLICY "Admins full access sf_empresas" ON public.sf_empresas FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_empresa_usuarios" ON public.sf_empresa_usuarios FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_clientes" ON public.sf_clientes FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_fornecedores" ON public.sf_fornecedores FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_categorias" ON public.sf_categorias FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_produtos" ON public.sf_produtos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_contas_bancarias" ON public.sf_contas_bancarias FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_lancamentos" ON public.sf_lancamentos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_transferencias" ON public.sf_transferencias FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_documentos_fiscais" ON public.sf_documentos_fiscais FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_integracoes" ON public.sf_integracoes FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins full access sf_webhooks" ON public.sf_webhooks FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));

-- Updated_at triggers
CREATE TRIGGER update_sf_empresas_updated_at BEFORE UPDATE ON public.sf_empresas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_sf_clientes_updated_at BEFORE UPDATE ON public.sf_clientes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_sf_fornecedores_updated_at BEFORE UPDATE ON public.sf_fornecedores FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_sf_produtos_updated_at BEFORE UPDATE ON public.sf_produtos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_sf_lancamentos_updated_at BEFORE UPDATE ON public.sf_lancamentos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
