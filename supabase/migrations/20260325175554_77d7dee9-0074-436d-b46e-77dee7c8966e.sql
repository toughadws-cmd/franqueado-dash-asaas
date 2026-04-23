
-- Marketing module tables

-- Categories
CREATE TABLE public.mkt_categorias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.mkt_categorias ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access mkt_categorias" ON public.mkt_categorias FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view mkt_categorias" ON public.mkt_categorias FOR SELECT TO authenticated USING (true);

-- Templates
CREATE TABLE public.mkt_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  descricao text,
  categoria text,
  formato text NOT NULL DEFAULT 'flyer',
  campanha text,
  imagem_base_url text,
  largura integer NOT NULL DEFAULT 800,
  altura integer NOT NULL DEFAULT 600,
  status text NOT NULL DEFAULT 'rascunho',
  created_by uuid NOT NULL,
  escola_id uuid REFERENCES public.escolas(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.mkt_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access mkt_templates" ON public.mkt_templates FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view published mkt_templates" ON public.mkt_templates FOR SELECT TO authenticated USING (status = 'publicado');

-- Template fields
CREATE TABLE public.mkt_template_campos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.mkt_templates(id) ON DELETE CASCADE,
  tipo text NOT NULL DEFAULT 'texto_curto',
  label text NOT NULL,
  valor_padrao text,
  placeholder text,
  pos_x numeric NOT NULL DEFAULT 0,
  pos_y numeric NOT NULL DEFAULT 0,
  largura numeric NOT NULL DEFAULT 200,
  altura numeric NOT NULL DEFAULT 40,
  fonte text DEFAULT 'Inter',
  tamanho_fonte integer DEFAULT 16,
  cor text DEFAULT '#000000',
  alinhamento text DEFAULT 'left',
  max_caracteres integer,
  fonte_travada boolean NOT NULL DEFAULT false,
  cor_travada boolean NOT NULL DEFAULT false,
  ordem integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.mkt_template_campos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access mkt_template_campos" ON public.mkt_template_campos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view mkt_template_campos" ON public.mkt_template_campos FOR SELECT TO authenticated USING (true);

-- User projects
CREATE TABLE public.mkt_projetos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.mkt_templates(id),
  user_id uuid NOT NULL,
  escola_id uuid REFERENCES public.escolas(id),
  titulo text NOT NULL,
  dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  thumbnail_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.mkt_projetos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access mkt_projetos" ON public.mkt_projetos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can manage own mkt_projetos" ON public.mkt_projetos FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Franqueados can view escola mkt_projetos" ON public.mkt_projetos FOR SELECT TO authenticated USING (has_role(auth.uid(), 'franqueado') AND user_has_escola_access(auth.uid(), escola_id));

-- Storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('marketing', 'marketing', true);
CREATE POLICY "Admins can upload marketing files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'marketing' AND has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can view marketing files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'marketing');
CREATE POLICY "Admins can delete marketing files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'marketing' AND has_role(auth.uid(), 'admin'));
CREATE POLICY "Anyone can upload to marketing" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'marketing');

-- Triggers
CREATE TRIGGER update_mkt_templates_updated_at BEFORE UPDATE ON public.mkt_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_mkt_projetos_updated_at BEFORE UPDATE ON public.mkt_projetos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
