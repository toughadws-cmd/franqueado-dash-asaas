
-- CRM Columns table
CREATE TABLE public.crm_columns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  cor text NOT NULL DEFAULT '#6366f1',
  ordem integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.crm_columns ENABLE ROW LEVEL SECURITY;

-- Only admins can manage columns
CREATE POLICY "Admins can do everything on crm_columns"
  ON public.crm_columns FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- All authenticated can view columns
CREATE POLICY "Authenticated users can view crm_columns"
  ON public.crm_columns FOR SELECT TO authenticated
  USING (true);

-- CRM Leads table
CREATE TABLE public.crm_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  telefone text,
  email text,
  escola_id uuid REFERENCES public.escolas(id),
  coluna_id uuid NOT NULL REFERENCES public.crm_columns(id),
  responsavel_id uuid,
  origem text DEFAULT 'manual',
  observacoes text,
  valor_estimado numeric,
  data_followup date,
  tags text[] DEFAULT '{}',
  ordem integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.crm_leads ENABLE ROW LEVEL SECURITY;

-- Admins full access
CREATE POLICY "Admins can do everything on crm_leads"
  ON public.crm_leads FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Franqueados/consultores can view leads from their escolas
CREATE POLICY "Users can view leads from their escolas"
  ON public.crm_leads FOR SELECT TO authenticated
  USING (
    public.user_has_escola_access(auth.uid(), escola_id)
    OR escola_id IS NULL
  );

-- Franqueados/consultores can insert leads
CREATE POLICY "Users can insert leads"
  ON public.crm_leads FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND (escola_id IS NULL OR public.user_has_escola_access(auth.uid(), escola_id))
  );

-- Franqueados/consultores can update leads from their escolas
CREATE POLICY "Users can update leads from their escolas"
  ON public.crm_leads FOR UPDATE TO authenticated
  USING (
    public.user_has_escola_access(auth.uid(), escola_id)
    OR escola_id IS NULL
  )
  WITH CHECK (
    public.user_has_escola_access(auth.uid(), escola_id)
    OR escola_id IS NULL
  );

-- Updated_at triggers
CREATE TRIGGER update_crm_columns_updated_at
  BEFORE UPDATE ON public.crm_columns
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_crm_leads_updated_at
  BEFORE UPDATE ON public.crm_leads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for leads
ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_leads;

-- Insert default columns
INSERT INTO public.crm_columns (nome, cor, ordem) VALUES
  ('Novo Lead', '#6366f1', 0),
  ('Em Contato', '#f59e0b', 1),
  ('Negociação', '#3b82f6', 2),
  ('Proposta Enviada', '#8b5cf6', 3),
  ('Ganho', '#10b981', 4),
  ('Perdido', '#ef4444', 5);
