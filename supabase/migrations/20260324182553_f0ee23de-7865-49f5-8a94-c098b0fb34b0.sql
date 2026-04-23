
-- Tabela de documentos do aluno
CREATE TABLE public.aluno_documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aluno_id uuid NOT NULL REFERENCES public.alunos(id) ON DELETE CASCADE,
  escola_id uuid NOT NULL,
  nome text NOT NULL,
  url text NOT NULL,
  tamanho integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.aluno_documentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access aluno_documentos" ON public.aluno_documentos
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Escola users can manage aluno_documentos" ON public.aluno_documentos
  FOR ALL TO authenticated USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- Bucket de storage
INSERT INTO storage.buckets (id, name, public) VALUES ('aluno-documentos', 'aluno-documentos', true);

CREATE POLICY "Authenticated users can upload aluno docs" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'aluno-documentos');

CREATE POLICY "Authenticated users can view aluno docs" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'aluno-documentos');

CREATE POLICY "Authenticated users can delete aluno docs" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'aluno-documentos');
