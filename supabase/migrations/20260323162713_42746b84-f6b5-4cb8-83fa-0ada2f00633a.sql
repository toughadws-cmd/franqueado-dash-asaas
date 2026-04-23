ALTER TABLE public.contrato_templates ADD COLUMN IF NOT EXISTS papel_timbrado_url text;

UPDATE storage.buckets SET public = true WHERE id = 'contratos';

CREATE POLICY "Anyone can view contratos files" ON storage.objects FOR SELECT TO public USING (bucket_id = 'contratos');

CREATE POLICY "Authenticated users can upload contratos files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'contratos');

CREATE POLICY "Authenticated users can update contratos files" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'contratos');

CREATE POLICY "Authenticated users can delete contratos files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'contratos');