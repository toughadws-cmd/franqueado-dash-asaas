-- Permitir leitura pública das escolas ativas (apenas para ranking)
CREATE POLICY "Public can view active escolas for ranking"
ON escolas FOR SELECT
TO anon
USING (ativa = true);

-- Permitir leitura pública das matrículas (para contagem no ranking)
CREATE POLICY "Public can view matriculas for ranking"
ON matriculas FOR SELECT
TO anon
USING (true);