
-- Remove the overly permissive SELECT policy
DROP POLICY IF EXISTS "Authenticated users can view all matriculas for ranking" ON public.matriculas;

-- Create a view exposing only non-PII fields for ranking
CREATE OR REPLACE VIEW public.matriculas_ranking
WITH (security_invoker = on) AS
  SELECT id, escola_id, data_matricula, livro_id, consultor_id, is_placeholder
  FROM public.matriculas;

-- New policy: admins see all, others see only their escolas
CREATE POLICY "Users can view matriculas of their escolas"
ON public.matriculas
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR escola_id IN (SELECT public.get_user_escolas(auth.uid()))
);
