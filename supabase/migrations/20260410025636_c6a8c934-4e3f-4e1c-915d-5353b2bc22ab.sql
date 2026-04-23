CREATE POLICY "public_read_timbrados"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'contratos' AND name LIKE 'timbrados/%');