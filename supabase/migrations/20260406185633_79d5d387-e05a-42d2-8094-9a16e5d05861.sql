
DROP POLICY IF EXISTS "Escola users can upload aluno docs" ON storage.objects;

CREATE POLICY "Authenticated can upload aluno docs"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'aluno-documentos');
