
-- Table 1: treinamentos
CREATE TABLE public.treinamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  descricao text,
  setor text NOT NULL,
  data_treinamento date NOT NULL,
  horario time NOT NULL,
  duracao_minutos integer DEFAULT 60,
  created_by uuid NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE public.treinamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access treinamentos" ON public.treinamentos
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can view treinamentos" ON public.treinamentos
  FOR SELECT TO authenticated
  USING (true);

-- Table 2: treinamento_presencas
CREATE TABLE public.treinamento_presencas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  treinamento_id uuid NOT NULL REFERENCES public.treinamentos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  escola_id uuid NOT NULL REFERENCES public.escolas(id),
  created_by uuid,
  created_at timestamptz DEFAULT now(),
  UNIQUE(treinamento_id, user_id)
);
ALTER TABLE public.treinamento_presencas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access treinamento_presencas" ON public.treinamento_presencas
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can view treinamento_presencas" ON public.treinamento_presencas
  FOR SELECT TO authenticated
  USING (true);

-- Table 3: treinamento_confirmacoes
CREATE TABLE public.treinamento_confirmacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  treinamento_id uuid NOT NULL REFERENCES public.treinamentos(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  confirmado boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  UNIQUE(treinamento_id, user_id)
);
ALTER TABLE public.treinamento_confirmacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access treinamento_confirmacoes" ON public.treinamento_confirmacoes
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can manage own confirmacoes" ON public.treinamento_confirmacoes
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Authenticated can view treinamento_confirmacoes" ON public.treinamento_confirmacoes
  FOR SELECT TO authenticated
  USING (true);
