-- Allow franqueados and consultores to update livro_id on matriculas they have access to
CREATE POLICY "Users can update livro on their escola matriculas"
ON public.matriculas
FOR UPDATE
USING (user_has_escola_access(auth.uid(), escola_id))
WITH CHECK (user_has_escola_access(auth.uid(), escola_id));