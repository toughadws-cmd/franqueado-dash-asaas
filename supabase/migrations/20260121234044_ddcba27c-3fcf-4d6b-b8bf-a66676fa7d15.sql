-- Create livros table
CREATE TABLE public.livros (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nome TEXT NOT NULL,
  descricao TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.livros ENABLE ROW LEVEL SECURITY;

-- RLS Policies for livros
CREATE POLICY "Admins can do everything on livros"
ON public.livros
FOR ALL
USING (has_role(auth.uid(), 'admin'))
WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Everyone can view active livros"
ON public.livros
FOR SELECT
USING (ativo = true);

-- Add livro_id column to matriculas
ALTER TABLE public.matriculas
ADD COLUMN livro_id UUID REFERENCES public.livros(id);

-- Create trigger for updated_at on livros
CREATE TRIGGER update_livros_updated_at
BEFORE UPDATE ON public.livros
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert some default books
INSERT INTO public.livros (nome) VALUES 
  ('Livro 1'),
  ('Livro 2'),
  ('Livro 3'),
  ('Livro 4'),
  ('Livro 5');