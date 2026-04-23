-- Remove as políticas públicas de ranking
DROP POLICY IF EXISTS "Public can view active escolas for ranking" ON public.escolas;
DROP POLICY IF EXISTS "Public can view matriculas for ranking" ON public.matriculas;

-- Criar política para escolas: todos autenticados podem ver escolas ativas
CREATE POLICY "Authenticated users can view active escolas"
ON public.escolas
FOR SELECT
TO authenticated
USING (ativa = true);

-- Criar política para matrículas: todos autenticados podem ver para ranking
CREATE POLICY "Authenticated users can view all matriculas for ranking"
ON public.matriculas
FOR SELECT
TO authenticated
USING (true);