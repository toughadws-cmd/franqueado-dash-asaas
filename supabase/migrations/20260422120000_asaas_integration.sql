-- =========================================================================
-- ASAAS INTEGRATION - FASE 1
-- Sistema de contas (matriz) e subcontas (franqueados) Asaas
-- =========================================================================

-- garante que o vault esta disponivel (necessario p/ guardar api keys)
CREATE EXTENSION IF NOT EXISTS supabase_vault;

-- -------------------------------------------------------------------------
-- ENUMS
-- -------------------------------------------------------------------------
CREATE TYPE public.asaas_env AS ENUM ('sandbox', 'production');

CREATE TYPE public.asaas_subconta_status AS ENUM (
  'pendente',      -- ainda nao enviada ao Asaas
  'em_analise',    -- enviada, aguardando aprovacao
  'aprovada',
  'rejeitada',
  'bloqueada'
);

CREATE TYPE public.asaas_cobranca_status AS ENUM (
  'PENDING',
  'RECEIVED',
  'CONFIRMED',
  'OVERDUE',
  'REFUNDED',
  'RECEIVED_IN_CASH',
  'REFUND_REQUESTED',
  'CHARGEBACK_REQUESTED',
  'CHARGEBACK_DISPUTE',
  'AWAITING_CHARGEBACK_REVERSAL',
  'DUNNING_REQUESTED',
  'DUNNING_RECEIVED',
  'AWAITING_RISK_ANALYSIS',
  'DELETED'
);

CREATE TYPE public.asaas_billing_type AS ENUM ('BOLETO', 'CREDIT_CARD', 'PIX', 'UNDEFINED');

CREATE TYPE public.asaas_assinatura_ciclo AS ENUM (
  'WEEKLY', 'BIWEEKLY', 'MONTHLY', 'BIMONTHLY', 'QUARTERLY',
  'SEMIANNUALLY', 'YEARLY'
);

-- -------------------------------------------------------------------------
-- CONFIG GLOBAL (matriz)
-- 1 unica linha. API key NAO fica aqui - vai em secret de Edge Function.
-- Aqui guardamos: walletId da matriz, valor do royalty, ambiente.
-- -------------------------------------------------------------------------
CREATE TABLE public.asaas_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ambiente asaas_env NOT NULL DEFAULT 'sandbox',
  wallet_id_matriz text NOT NULL,
  royalty_valor_fixo numeric(10,2) NOT NULL DEFAULT 0,
  webhook_token text,                  -- token usado para validar callbacks
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT asaas_config_singleton CHECK (true)
);

-- garante 1 unica linha ativa
CREATE UNIQUE INDEX asaas_config_unique_ativa
  ON public.asaas_config ((ativo)) WHERE ativo = true;

ALTER TABLE public.asaas_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage asaas_config" ON public.asaas_config FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can read asaas_config" ON public.asaas_config FOR SELECT TO authenticated
  USING (true);

-- -------------------------------------------------------------------------
-- SUBCONTAS (1:1 com escolas)
-- A api_key da subconta vem do Asaas no momento da criacao e fica armazenada
-- no Supabase Vault. Aqui guardamos apenas a referencia (vault_secret_id).
-- -------------------------------------------------------------------------
CREATE TABLE public.asaas_subcontas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL UNIQUE REFERENCES public.escolas(id) ON DELETE CASCADE,

  -- IDs retornados pelo Asaas
  asaas_account_id text,               -- "acc_xxx" ou similar
  wallet_id text,                      -- usado em splits
  api_key_vault_id uuid,               -- referencia ao secret no vault.secrets

  status asaas_subconta_status NOT NULL DEFAULT 'pendente',
  motivo_rejeicao text,

  -- Dados KYC enviados (espelho local do que foi mandado pro Asaas)
  cpf_cnpj text,
  razao_social text,
  nome_fantasia text,
  email text,
  telefone text,
  data_nascimento date,
  renda_mensal numeric(10,2),
  cep text,
  endereco text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  estado text,

  raw_response jsonb,                  -- ultima resposta do Asaas (debug)
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.asaas_subcontas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access asaas_subcontas" ON public.asaas_subcontas FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users can view their subconta" ON public.asaas_subcontas FOR SELECT TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id));

CREATE POLICY "Escola users can insert their subconta" ON public.asaas_subcontas FOR INSERT TO authenticated
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

CREATE POLICY "Escola users can update their pending subconta" ON public.asaas_subcontas FOR UPDATE TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id) AND status IN ('pendente', 'rejeitada'))
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

CREATE INDEX idx_asaas_subcontas_escola ON public.asaas_subcontas(escola_id);
CREATE INDEX idx_asaas_subcontas_status ON public.asaas_subcontas(status);

-- -------------------------------------------------------------------------
-- CLIENTES ASAAS (espelho local de customers do Asaas)
-- Vinculados a alunos. A subconta dona do cliente eh a da escola do aluno.
-- -------------------------------------------------------------------------
CREATE TABLE public.asaas_clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  aluno_id uuid REFERENCES public.alunos(id) ON DELETE SET NULL,

  asaas_customer_id text NOT NULL,     -- "cus_xxx"
  nome text NOT NULL,
  cpf_cnpj text,
  email text,
  telefone text,

  raw_response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE(escola_id, asaas_customer_id)
);

ALTER TABLE public.asaas_clientes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access asaas_clientes" ON public.asaas_clientes FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users manage their clientes" ON public.asaas_clientes FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

CREATE INDEX idx_asaas_clientes_escola ON public.asaas_clientes(escola_id);
CREATE INDEX idx_asaas_clientes_aluno ON public.asaas_clientes(aluno_id);

-- -------------------------------------------------------------------------
-- COBRANCAS (espelho local de payments do Asaas)
-- Vinculadas a uma receita local quando aplicavel.
-- -------------------------------------------------------------------------
CREATE TABLE public.asaas_cobrancas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  asaas_cliente_id uuid REFERENCES public.asaas_clientes(id) ON DELETE SET NULL,
  receita_id uuid REFERENCES public.receitas(id) ON DELETE SET NULL,
  asaas_assinatura_id uuid,            -- FK adicionada depois (forward ref)

  asaas_payment_id text NOT NULL,      -- "pay_xxx"
  asaas_subscription_id text,          -- caso venha de assinatura
  status asaas_cobranca_status NOT NULL DEFAULT 'PENDING',
  billing_type asaas_billing_type NOT NULL DEFAULT 'UNDEFINED',

  valor numeric(10,2) NOT NULL,
  valor_liquido numeric(10,2),
  valor_royalty numeric(10,2),         -- split que foi para a matriz
  data_vencimento date NOT NULL,
  data_pagamento date,

  -- Links uteis
  invoice_url text,
  bank_slip_url text,
  pix_qrcode text,                     -- payload copia-cola
  pix_qrcode_image text,               -- base64 ou URL

  descricao text,
  raw_response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE(escola_id, asaas_payment_id)
);

ALTER TABLE public.asaas_cobrancas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access asaas_cobrancas" ON public.asaas_cobrancas FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users manage their cobrancas" ON public.asaas_cobrancas FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

CREATE INDEX idx_asaas_cobrancas_escola ON public.asaas_cobrancas(escola_id);
CREATE INDEX idx_asaas_cobrancas_receita ON public.asaas_cobrancas(receita_id);
CREATE INDEX idx_asaas_cobrancas_status ON public.asaas_cobrancas(status);
CREATE INDEX idx_asaas_cobrancas_payment_id ON public.asaas_cobrancas(asaas_payment_id);

-- -------------------------------------------------------------------------
-- ASSINATURAS (mensalidades automaticas do Asaas)
-- -------------------------------------------------------------------------
CREATE TABLE public.asaas_assinaturas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  asaas_cliente_id uuid NOT NULL REFERENCES public.asaas_clientes(id) ON DELETE CASCADE,
  aluno_id uuid REFERENCES public.alunos(id) ON DELETE SET NULL,

  asaas_subscription_id text NOT NULL, -- "sub_xxx"
  status text NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE | INACTIVE | EXPIRED
  billing_type asaas_billing_type NOT NULL DEFAULT 'BOLETO',
  ciclo asaas_assinatura_ciclo NOT NULL DEFAULT 'MONTHLY',
  valor numeric(10,2) NOT NULL,
  proxima_cobranca date,
  data_inicio date NOT NULL,
  data_fim date,
  descricao text,
  is_mensalidade boolean NOT NULL DEFAULT true,  -- se true, aplica royalty no split

  raw_response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE(escola_id, asaas_subscription_id)
);

ALTER TABLE public.asaas_assinaturas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access asaas_assinaturas" ON public.asaas_assinaturas FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Escola users manage their assinaturas" ON public.asaas_assinaturas FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

CREATE INDEX idx_asaas_assinaturas_escola ON public.asaas_assinaturas(escola_id);
CREATE INDEX idx_asaas_assinaturas_aluno ON public.asaas_assinaturas(aluno_id);

-- forward reference de cobrancas -> assinaturas
ALTER TABLE public.asaas_cobrancas
  ADD CONSTRAINT fk_asaas_cobrancas_assinatura
  FOREIGN KEY (asaas_assinatura_id) REFERENCES public.asaas_assinaturas(id) ON DELETE SET NULL;

-- -------------------------------------------------------------------------
-- WEBHOOK LOG (auditoria de tudo que o Asaas mandou)
-- -------------------------------------------------------------------------
CREATE TABLE public.asaas_webhooks_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event text NOT NULL,                 -- "PAYMENT_RECEIVED", etc.
  asaas_payment_id text,
  asaas_subscription_id text,
  payload jsonb NOT NULL,
  processed boolean NOT NULL DEFAULT false,
  processing_error text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);

ALTER TABLE public.asaas_webhooks_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read asaas_webhooks_log" ON public.asaas_webhooks_log FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'));

CREATE INDEX idx_asaas_webhooks_event ON public.asaas_webhooks_log(event);
CREATE INDEX idx_asaas_webhooks_payment ON public.asaas_webhooks_log(asaas_payment_id);
CREATE INDEX idx_asaas_webhooks_processed ON public.asaas_webhooks_log(processed);

-- -------------------------------------------------------------------------
-- TRIGGERS de updated_at
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tg_asaas_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER asaas_config_updated_at      BEFORE UPDATE ON public.asaas_config       FOR EACH ROW EXECUTE FUNCTION public.tg_asaas_set_updated_at();
CREATE TRIGGER asaas_subcontas_updated_at   BEFORE UPDATE ON public.asaas_subcontas    FOR EACH ROW EXECUTE FUNCTION public.tg_asaas_set_updated_at();
CREATE TRIGGER asaas_clientes_updated_at    BEFORE UPDATE ON public.asaas_clientes     FOR EACH ROW EXECUTE FUNCTION public.tg_asaas_set_updated_at();
CREATE TRIGGER asaas_cobrancas_updated_at   BEFORE UPDATE ON public.asaas_cobrancas    FOR EACH ROW EXECUTE FUNCTION public.tg_asaas_set_updated_at();
CREATE TRIGGER asaas_assinaturas_updated_at BEFORE UPDATE ON public.asaas_assinaturas  FOR EACH ROW EXECUTE FUNCTION public.tg_asaas_set_updated_at();

-- -------------------------------------------------------------------------
-- RPC helpers (chamados pelas Edge Functions com service role)
-- -------------------------------------------------------------------------

-- Salva a api_key de uma subconta no Vault e devolve o id do secret.
-- Chamado a partir da edge function asaas-proxy ao criar uma subconta.
CREATE OR REPLACE FUNCTION public.asaas_store_subconta_apikey(
  p_subconta_id uuid,
  p_api_key text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault
AS $$
DECLARE
  v_secret_id uuid;
  v_name text;
BEGIN
  v_name := 'asaas_subconta_' || p_subconta_id::text;

  -- cria secret no vault
  v_secret_id := vault.create_secret(p_api_key, v_name, 'Asaas API key da subconta ' || p_subconta_id::text);

  -- atualiza subconta
  UPDATE public.asaas_subcontas
     SET api_key_vault_id = v_secret_id
   WHERE id = p_subconta_id;

  RETURN v_secret_id;
END;
$$;

REVOKE ALL ON FUNCTION public.asaas_store_subconta_apikey(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.asaas_store_subconta_apikey(uuid, text) TO service_role;

-- Recupera a api_key descriptografada de uma subconta.
-- Acesso restrito ao service_role (usado pela edge function).
CREATE OR REPLACE FUNCTION public.asaas_get_subconta_apikey(p_subconta_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault
AS $$
DECLARE
  v_vault_id uuid;
  v_key text;
BEGIN
  SELECT api_key_vault_id INTO v_vault_id
    FROM public.asaas_subcontas
   WHERE id = p_subconta_id;

  IF v_vault_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets
   WHERE id = v_vault_id;

  RETURN v_key;
END;
$$;

REVOKE ALL ON FUNCTION public.asaas_get_subconta_apikey(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.asaas_get_subconta_apikey(uuid) TO service_role;
