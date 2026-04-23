CREATE POLICY "Franqueados can view escola user roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'franqueado'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.usuario_escolas ue
    WHERE ue.user_id = user_roles.user_id
      AND user_has_escola_access(auth.uid(), ue.escola_id)
  )
);