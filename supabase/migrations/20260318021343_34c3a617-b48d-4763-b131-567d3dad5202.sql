
-- Enum for redemption status
CREATE TYPE public.resgate_status AS ENUM ('pendente', 'enviado', 'cancelado');

-- Products table
CREATE TABLE public.loja_produtos (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  descricao TEXT,
  imagem_url TEXT,
  pontos_custo INTEGER NOT NULL,
  estoque INTEGER,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Redemptions table
CREATE TABLE public.loja_resgates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  produto_id UUID NOT NULL REFERENCES public.loja_produtos(id),
  pontos_gastos INTEGER NOT NULL,
  status public.resgate_status NOT NULL DEFAULT 'pendente',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS for loja_produtos
ALTER TABLE public.loja_produtos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on loja_produtos"
  ON public.loja_produtos FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated can view active products"
  ON public.loja_produtos FOR SELECT
  TO authenticated
  USING (ativo = true);

-- RLS for loja_resgates
ALTER TABLE public.loja_resgates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on loja_resgates"
  ON public.loja_resgates FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view own resgates"
  ON public.loja_resgates FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own resgates"
  ON public.loja_resgates FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Storage bucket for product images
INSERT INTO storage.buckets (id, name, public) VALUES ('produtos', 'produtos', true);

-- Storage policy: admins can upload
CREATE POLICY "Admins can upload product images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'produtos' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update product images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'produtos' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete product images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'produtos' AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view product images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'produtos');

-- Trigger for updated_at
CREATE TRIGGER update_loja_produtos_updated_at
  BEFORE UPDATE ON public.loja_produtos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_loja_resgates_updated_at
  BEFORE UPDATE ON public.loja_resgates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
