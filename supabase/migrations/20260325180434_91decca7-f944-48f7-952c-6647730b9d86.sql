
CREATE POLICY "Franqueados can delete collaborator roles"
ON public.user_roles FOR DELETE TO authenticated
USING (
  has_role(auth.uid(), 'franqueado'::app_role)
  AND role NOT IN ('admin', 'franqueado')
  AND EXISTS (
    SELECT 1 FROM public.usuario_escolas ue
    WHERE ue.user_id = user_roles.user_id
      AND user_has_escola_access(auth.uid(), ue.escola_id)
  )
);

CREATE POLICY "Franqueados can insert collaborator roles"
ON public.user_roles FOR INSERT TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'franqueado'::app_role)
  AND role NOT IN ('admin', 'franqueado')
  AND EXISTS (
    SELECT 1 FROM public.usuario_escolas ue
    WHERE ue.user_id = user_roles.user_id
      AND user_has_escola_access(auth.uid(), ue.escola_id)
  )
);
