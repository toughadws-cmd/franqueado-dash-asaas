-- 1. Adicionar preco_custo na tabela livros
ALTER TABLE public.livros 
ADD COLUMN IF NOT EXISTS preco_custo DECIMAL(10,2) DEFAULT NULL;

-- 2. Criar tabela de precos por escola
CREATE TABLE IF NOT EXISTS public.livros_precos_escola (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  livro_id UUID NOT NULL REFERENCES public.livros(id) ON DELETE CASCADE,
  escola_id UUID NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  preco_venda DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(livro_id, escola_id)
);

-- 3. Habilitar RLS
ALTER TABLE public.livros_precos_escola ENABLE ROW LEVEL SECURITY;

-- 4. Politicas RLS
CREATE POLICY "Admins can do everything on livros_precos_escola"
  ON public.livros_precos_escola FOR ALL
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Franqueados can view their escola prices"
  ON public.livros_precos_escola FOR SELECT
  USING (user_has_escola_access(auth.uid(), escola_id));

CREATE POLICY "Franqueados can manage their escola prices"
  ON public.livros_precos_escola FOR INSERT
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

CREATE POLICY "Franqueados can update their escola prices"
  ON public.livros_precos_escola FOR UPDATE
  USING (user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- 5. Trigger para updated_at
CREATE TRIGGER update_livros_precos_escola_updated_at
  BEFORE UPDATE ON public.livros_precos_escola
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();