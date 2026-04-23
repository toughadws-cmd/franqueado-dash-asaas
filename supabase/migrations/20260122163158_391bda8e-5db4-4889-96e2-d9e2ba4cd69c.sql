-- Criar tabela de sons
CREATE TABLE public.sons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🔊',
  arquivo_url TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Habilitar RLS
ALTER TABLE public.sons ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
CREATE POLICY "Admins can do everything on sons"
ON public.sons FOR ALL
USING (has_role(auth.uid(), 'admin'))
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Everyone can view active sons"
ON public.sons FOR SELECT
USING (ativo = true);

-- Trigger para updated_at
CREATE TRIGGER update_sons_updated_at
BEFORE UPDATE ON public.sons
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Criar bucket de storage para sons
INSERT INTO storage.buckets (id, name, public)
VALUES ('sounds', 'sounds', true);

-- Políticas de storage
CREATE POLICY "Admins can upload sounds"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'sounds' AND
  has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins can update sounds"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'sounds' AND
  has_role(auth.uid(), 'admin')
);

CREATE POLICY "Admins can delete sounds"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'sounds' AND
  has_role(auth.uid(), 'admin')
);

CREATE POLICY "Public can read sounds"
ON storage.objects FOR SELECT
USING (bucket_id = 'sounds');