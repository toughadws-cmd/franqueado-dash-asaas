
CREATE TABLE public.adesao_status (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  escola_id UUID NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE UNIQUE,
  status TEXT NOT NULL DEFAULT 'em_conversa',
  valor_mensal NUMERIC,
  data_inicio DATE,
  atualizado_por UUID NOT NULL,
  notificacao_vista BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.adesao_status ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view adesao_status"
  ON public.adesao_status FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert adesao_status"
  ON public.adesao_status FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update adesao_status"
  ON public.adesao_status FOR UPDATE TO authenticated
  USING (true);
