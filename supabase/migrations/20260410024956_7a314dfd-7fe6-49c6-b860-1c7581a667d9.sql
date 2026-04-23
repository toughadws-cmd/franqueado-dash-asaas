
DROP POLICY "Escola users can manage turma_aulas" ON public.turma_aulas;

CREATE POLICY "Escola users can manage turma_aulas"
ON public.turma_aulas FOR ALL TO authenticated
USING (
  CASE
    WHEN turma_id IS NOT NULL THEN
      EXISTS (SELECT 1 FROM turmas t WHERE t.id = turma_aulas.turma_id AND user_has_escola_access(auth.uid(), t.escola_id))
    ELSE
      EXISTS (SELECT 1 FROM usuario_escolas WHERE user_id = auth.uid())
  END
)
WITH CHECK (
  CASE
    WHEN turma_id IS NOT NULL THEN
      EXISTS (SELECT 1 FROM turmas t WHERE t.id = turma_aulas.turma_id AND user_has_escola_access(auth.uid(), t.escola_id))
    ELSE
      EXISTS (SELECT 1 FROM usuario_escolas WHERE user_id = auth.uid())
  END
);
