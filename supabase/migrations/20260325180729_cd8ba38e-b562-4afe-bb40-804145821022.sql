CREATE POLICY "Escola users can view escola user roles"
ON public.user_roles FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.usuario_escolas ue1
    JOIN public.usuario_escolas ue2 ON ue1.escola_id = ue2.escola_id
    WHERE ue1.user_id = auth.uid()
      AND ue2.user_id = user_roles.user_id
  )
);