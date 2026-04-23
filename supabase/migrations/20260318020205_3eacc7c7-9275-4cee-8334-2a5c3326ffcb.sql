
-- Table for achievement prizes
CREATE TABLE public.conquista_premios (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  escola_id UUID NOT NULL REFERENCES public.escolas(id),
  escola_nome TEXT NOT NULL,
  user_nome TEXT NOT NULL DEFAULT '',
  brinde TEXT NOT NULL,
  mes INTEGER NOT NULL,
  ano INTEGER NOT NULL,
  enviado BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, escola_id, mes, ano)
);

-- Enable RLS
ALTER TABLE public.conquista_premios ENABLE ROW LEVEL SECURITY;

-- Admins full access
CREATE POLICY "Admins can do everything on conquista_premios"
  ON public.conquista_premios FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Users can insert their own prizes
CREATE POLICY "Users can insert own conquista_premios"
  ON public.conquista_premios FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Users can view their own prizes
CREATE POLICY "Users can view own conquista_premios"
  ON public.conquista_premios FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());
