
-- NPS Alunos table
CREATE TABLE public.nps_alunos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  aluno_id UUID REFERENCES public.alunos(id) ON DELETE CASCADE NOT NULL,
  escola_id UUID REFERENCES public.escolas(id) NOT NULL,
  token TEXT NOT NULL DEFAULT encode(extensions.gen_random_bytes(4), 'hex'),
  recomendaria BOOLEAN,
  nota_professor INTEGER,
  nota_estrutura INTEGER,
  nota_metodologia INTEGER,
  aprende BOOLEAN,
  respondido_at TIMESTAMP WITH TIME ZONE,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(token)
);

ALTER TABLE public.nps_alunos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access nps_alunos" ON public.nps_alunos
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Escola users can manage nps_alunos" ON public.nps_alunos
  FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

CREATE POLICY "Anon can view nps_alunos for voting" ON public.nps_alunos
  FOR SELECT TO anon
  USING (true);
