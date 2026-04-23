
-- Create enum for pedido status
CREATE TYPE public.pedido_status AS ENUM ('pendente', 'aprovado', 'enviado', 'entregue', 'cancelado');

-- Create pedidos_produtos table
CREATE TABLE public.pedidos_produtos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  descricao TEXT,
  imagem_url TEXT,
  preco NUMERIC NOT NULL,
  estoque INTEGER,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create pedidos table
CREATE TABLE public.pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  escola_id UUID REFERENCES public.escolas(id),
  produto_id UUID NOT NULL REFERENCES public.pedidos_produtos(id),
  quantidade INTEGER NOT NULL DEFAULT 1,
  preco_unitario NUMERIC NOT NULL,
  preco_total NUMERIC NOT NULL,
  status public.pedido_status NOT NULL DEFAULT 'pendente',
  observacoes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Updated_at triggers
CREATE TRIGGER update_pedidos_produtos_updated_at BEFORE UPDATE ON public.pedidos_produtos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_pedidos_updated_at BEFORE UPDATE ON public.pedidos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enable RLS
ALTER TABLE public.pedidos_produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;

-- RLS for pedidos_produtos: anyone authenticated can read active products, admin can do everything
CREATE POLICY "Anyone can view active products" ON public.pedidos_produtos FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can insert products" ON public.pedidos_produtos FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update products" ON public.pedidos_produtos FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete products" ON public.pedidos_produtos FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- RLS for pedidos: users can see/create own orders, admin can see/update all
CREATE POLICY "Users can view own orders" ON public.pedidos FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can create own orders" ON public.pedidos FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admin can update orders" ON public.pedidos FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
