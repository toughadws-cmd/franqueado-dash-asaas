
CREATE TYPE public.agendamento_origem AS ENUM (
  'indicacao_aluno', 'instagram', 'google', 'visita_espontanea', 'acao_comercial'
);

CREATE TYPE public.agendamento_temperatura AS ENUM ('quente', 'morno', 'frio');

CREATE TYPE public.agendamento_status AS ENUM (
  'agendado', 'compareceu', 'nao_compareceu', 'remarcado', 'retorno_venda'
);

CREATE TABLE public.agendamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultor_id uuid NOT NULL,
  escola_id uuid REFERENCES public.escolas(id),
  data_agendamento date NOT NULL,
  horario time NOT NULL,
  nome text NOT NULL,
  telefone text,
  idade integer,
  nome_responsavel text,
  origem agendamento_origem NOT NULL,
  indicacao_aluno_nome text,
  temperatura agendamento_temperatura NOT NULL DEFAULT 'morno',
  curso text GENERATED ALWAYS AS (
    CASE
      WHEN idade IS NULL THEN NULL
      WHEN idade <= 6 THEN 'Kids'
      WHEN idade BETWEEN 7 AND 10 THEN 'Adventure'
      WHEN idade BETWEEN 11 AND 14 THEN 'Connect'
      ELSE 'Discover'
    END
  ) STORED,
  status agendamento_status NOT NULL DEFAULT 'agendado',
  data_retorno date,
  observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agendamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on agendamentos"
ON public.agendamentos FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'))
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own agendamentos"
ON public.agendamentos FOR SELECT TO authenticated
USING (consultor_id = auth.uid() OR user_has_escola_access(auth.uid(), escola_id));

CREATE POLICY "Users can insert own agendamentos"
ON public.agendamentos FOR INSERT TO authenticated
WITH CHECK (consultor_id = auth.uid());

CREATE POLICY "Users can update own agendamentos"
ON public.agendamentos FOR UPDATE TO authenticated
USING (consultor_id = auth.uid())
WITH CHECK (consultor_id = auth.uid());

ALTER PUBLICATION supabase_realtime ADD TABLE public.agendamentos;

CREATE TRIGGER set_agendamentos_updated_at
  BEFORE UPDATE ON public.agendamentos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
