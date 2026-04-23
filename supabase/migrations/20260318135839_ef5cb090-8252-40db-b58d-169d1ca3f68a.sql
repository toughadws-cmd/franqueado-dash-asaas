CREATE POLICY "Franqueados can manage crm_columns"
ON public.crm_columns FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'franqueado'::app_role))
WITH CHECK (has_role(auth.uid(), 'franqueado'::app_role));