
CREATE TABLE public.demandas_sistema (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  descricao TEXT,
  criado_por UUID REFERENCES public.profiles(user_id) ON DELETE SET NULL,
  prioridade TEXT NOT NULL DEFAULT 'media',
  concluida BOOLEAN NOT NULL DEFAULT false,
  concluida_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.demandas_sistema ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access on demandas_sistema"
  ON public.demandas_sistema
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
