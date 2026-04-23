
CREATE TABLE public.notificacoes_push (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  mensagem text NOT NULL,
  tipo text NOT NULL DEFAULT 'manual',
  escola_id uuid REFERENCES public.escolas(id),
  user_id uuid,
  agendado_para timestamptz,
  recorrencia text,
  enviada boolean NOT NULL DEFAULT false,
  enviada_em timestamptz,
  resultado jsonb,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notificacoes_push ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access notificacoes_push"
  ON public.notificacoes_push FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
