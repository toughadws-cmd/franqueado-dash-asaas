-- Create a public RLS policy for anonymous users to view active schools during signup
CREATE POLICY "Anyone can view active escolas for signup"
ON public.escolas
FOR SELECT
TO anon
USING (ativa = true);