
CREATE TABLE public.escola_modulos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  modulo text NOT NULL,
  ativo boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (escola_id, modulo)
);

ALTER TABLE public.escola_modulos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access escola_modulos"
  ON public.escola_modulos FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated can view escola_modulos"
  ON public.escola_modulos FOR SELECT TO authenticated
  USING (true);
