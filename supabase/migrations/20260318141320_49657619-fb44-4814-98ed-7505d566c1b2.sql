-- 1. Franqueados podem ver usuario_escolas das suas escolas
CREATE POLICY "Franqueados can view escola users"
ON public.usuario_escolas FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'franqueado'::app_role)
  AND user_has_escola_access(auth.uid(), escola_id)
);

-- 2. Franqueados podem atualizar profiles de usuários das suas escolas
CREATE POLICY "Franqueados can update escola profiles"
ON public.profiles FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'franqueado'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.usuario_escolas ue
    WHERE ue.user_id = profiles.user_id
      AND user_has_escola_access(auth.uid(), ue.escola_id)
  )
);