
CREATE TABLE public.usuario_modulos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  modulo text NOT NULL,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, modulo)
);

ALTER TABLE public.usuario_modulos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access usuario_modulos"
  ON public.usuario_modulos FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Franqueados can manage usuario_modulos for their escola users"
  ON public.usuario_modulos FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'franqueado') AND
    EXISTS (
      SELECT 1 FROM public.usuario_escolas ue1
      JOIN public.usuario_escolas ue2 ON ue1.escola_id = ue2.escola_id
      WHERE ue1.user_id = auth.uid() AND ue2.user_id = usuario_modulos.user_id
    )
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'franqueado') AND
    EXISTS (
      SELECT 1 FROM public.usuario_escolas ue1
      JOIN public.usuario_escolas ue2 ON ue1.escola_id = ue2.escola_id
      WHERE ue1.user_id = auth.uid() AND ue2.user_id = usuario_modulos.user_id
    )
  );

CREATE POLICY "Users can view own usuario_modulos"
  ON public.usuario_modulos FOR SELECT TO authenticated
  USING (user_id = auth.uid());
