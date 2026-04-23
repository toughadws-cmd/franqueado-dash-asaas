-- Permitir que usuários autenticados vejam nomes de outros usuários para ranking
CREATE POLICY "Authenticated users can view profiles for ranking"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);