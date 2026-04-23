
-- Create nps_pesquisas table
CREATE TABLE public.nps_pesquisas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  franqueado_user_id uuid NOT NULL,
  escola_id uuid REFERENCES public.escolas(id),
  token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(3), 'hex'),
  respondido_at timestamptz,
  nota_pedagogico integer,
  nota_comercial integer,
  nota_marketing integer,
  nota_satisfacao_marca integer,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.nps_pesquisas ENABLE ROW LEVEL SECURITY;

-- Admin full access
CREATE POLICY "Admins full access nps_pesquisas"
  ON public.nps_pesquisas
  FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Anon can SELECT by token (for public voting page)
CREATE POLICY "Anon can view nps_pesquisa by token"
  ON public.nps_pesquisas
  FOR SELECT
  TO anon
  USING (true);
