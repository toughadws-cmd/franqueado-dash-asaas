-- =========================================================================
-- ASAAS - Geracao automatica de boletos para mensalidades (10 dias uteis
-- antes do vencimento) + suporte ao botao manual.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. Campos de email opcionais em alunos
--    (asaas aceita customer sem email, mas se tiver, ele dispara cobranca
--     por email automaticamente)
-- -------------------------------------------------------------------------
ALTER TABLE public.alunos
  ADD COLUMN IF NOT EXISTS email text NULL,
  ADD COLUMN IF NOT EXISTS responsavel_email text NULL;

-- -------------------------------------------------------------------------
-- 2. Funcao auxiliar: somar N dias uteis (segunda a sexta) a uma data
--    Sem feriados nacionais por enquanto (pode ser estendido depois)
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_business_days(p_date date, p_days integer)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  d date := p_date;
  remaining integer := p_days;
  step integer := CASE WHEN p_days >= 0 THEN 1 ELSE -1 END;
BEGIN
  IF p_days = 0 THEN RETURN d; END IF;
  WHILE remaining <> 0 LOOP
    d := d + step;
    -- 1=domingo, 7=sabado em ISO (extract dow: 0=dom, 6=sab)
    IF EXTRACT(DOW FROM d) NOT IN (0, 6) THEN
      remaining := remaining - step;
    END IF;
  END LOOP;
  RETURN d;
END;
$$;

GRANT EXECUTE ON FUNCTION public.add_business_days(date, integer) TO authenticated, service_role;

-- -------------------------------------------------------------------------
-- 3. Habilitar pg_cron e pg_net (necessarios para o job HTTP)
-- -------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- -------------------------------------------------------------------------
-- 4. Tabela de configuracao do cron de boletos (chamado pela edge function)
--    Guarda a URL e service_role key do projeto - usado pelo pg_cron pra
--    invocar a edge function via pg_net.
-- -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.asaas_cron_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_url text NOT NULL,                -- ex: https://xxx.supabase.co
  service_role_key text NOT NULL,           -- guardada aqui pq pg_cron precisa pra HTTP
  dias_uteis_antes integer NOT NULL DEFAULT 10,
  hora_execucao integer NOT NULL DEFAULT 6, -- 0-23
  ativo boolean NOT NULL DEFAULT true,
  ultima_execucao timestamptz,
  ultimo_resultado jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.asaas_cron_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage asaas_cron_config" ON public.asaas_cron_config FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- -------------------------------------------------------------------------
-- 5. Funcao chamada pelo pg_cron - dispara HTTP POST pra edge function
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.asaas_disparar_cron_boletos()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_config public.asaas_cron_config%ROWTYPE;
  v_request_id bigint;
BEGIN
  SELECT * INTO v_config FROM public.asaas_cron_config WHERE ativo = true LIMIT 1;
  IF v_config.id IS NULL THEN
    RAISE NOTICE 'asaas_cron_config nao configurado, pulando';
    RETURN;
  END IF;

  -- dispara HTTP assincrono via pg_net
  SELECT net.http_post(
    url := v_config.project_url || '/functions/v1/asaas-cron-gerar-boletos',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_config.service_role_key
    ),
    body := jsonb_build_object('dias_uteis_antes', v_config.dias_uteis_antes)
  ) INTO v_request_id;

  UPDATE public.asaas_cron_config
     SET ultima_execucao = now()
   WHERE id = v_config.id;
END;
$$;

REVOKE ALL ON FUNCTION public.asaas_disparar_cron_boletos() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.asaas_disparar_cron_boletos() TO service_role;

-- -------------------------------------------------------------------------
-- 6. Agendar no pg_cron - 6h da manha todos os dias
--    Se ja existe job com esse nome, remove antes (idempotencia)
-- -------------------------------------------------------------------------
DO $$
BEGIN
  PERFORM cron.unschedule('asaas-gerar-boletos-diario');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'asaas-gerar-boletos-diario',
  '0 6 * * *',                              -- 6h da manha, todo dia
  $$ SELECT public.asaas_disparar_cron_boletos(); $$
);

-- -------------------------------------------------------------------------
-- 7. Helper: indice em receitas para consulta de "vencimento em X dias"
-- -------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_receitas_vencimento_tipo
  ON public.receitas(data_vencimento, tipo)
  WHERE pago = false;
