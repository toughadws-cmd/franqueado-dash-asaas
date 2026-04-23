-- Allow users to insert their own escola link during signup
CREATE POLICY "Users can insert their own escola link"
ON public.usuario_escolas
FOR INSERT
WITH CHECK (user_id = auth.uid());