CREATE TABLE public.tutoriais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo text NOT NULL,
  descricao text,
  categoria text NOT NULL DEFAULT 'geral',
  conteudo text NOT NULL DEFAULT '',
  ordem int NOT NULL DEFAULT 0,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tutoriais ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read tutoriais"
  ON public.tutoriais FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Admins can manage tutoriais"
  ON public.tutoriais FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_tutoriais_updated_at
  BEFORE UPDATE ON public.tutoriais
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();