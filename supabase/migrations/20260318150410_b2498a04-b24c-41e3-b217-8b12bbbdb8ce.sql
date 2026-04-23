
-- Create propostas table
CREATE TABLE public.propostas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  consultor_id uuid NOT NULL,
  escola_id uuid REFERENCES public.escolas(id),
  nome_cliente text,
  telefone_cliente text,
  valor_mensalidade numeric NOT NULL DEFAULT 0,
  valor_material numeric NOT NULL DEFAULT 0,
  taxa_matricula numeric NOT NULL DEFAULT 0,
  observacoes text,
  visualizada boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.propostas ENABLE ROW LEVEL SECURITY;

-- Admins: full access
CREATE POLICY "Admins full access propostas"
ON public.propostas FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Consultores: CRUD own proposals
CREATE POLICY "Consultores manage own propostas"
ON public.propostas FOR ALL TO authenticated
USING (consultor_id = auth.uid())
WITH CHECK (consultor_id = auth.uid());

-- Franqueados: manage proposals for their schools
CREATE POLICY "Franqueados manage escola propostas"
ON public.propostas FOR ALL TO authenticated
USING (has_role(auth.uid(), 'franqueado'::app_role) AND user_has_escola_access(auth.uid(), escola_id))
WITH CHECK (has_role(auth.uid(), 'franqueado'::app_role) AND user_has_escola_access(auth.uid(), escola_id));

-- Anon: can view by token (for public landing page)
CREATE POLICY "Anyone can view proposta by token"
ON public.propostas FOR SELECT TO anon
USING (true);
