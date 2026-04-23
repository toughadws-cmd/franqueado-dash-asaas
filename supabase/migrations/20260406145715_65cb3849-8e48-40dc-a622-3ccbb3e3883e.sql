
CREATE POLICY "storage_aluno_docs_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'aluno-documentos')
WITH CHECK (bucket_id = 'aluno-documentos');
