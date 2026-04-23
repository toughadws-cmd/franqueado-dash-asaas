
-- Enum for point types
CREATE TYPE public.ponto_tipo AS ENUM ('matricula', 'resgate');

-- Enum for categories
CREATE TYPE public.franqueado_categoria AS ENUM ('bronze', 'silver', 'black', 'infinity');

-- Points log table
CREATE TABLE public.franqueado_pontos_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  escola_id UUID REFERENCES public.escolas(id),
  matricula_id UUID REFERENCES public.matriculas(id) ON DELETE SET NULL,
  pontos INTEGER NOT NULL DEFAULT 30,
  tipo public.ponto_tipo NOT NULL DEFAULT 'matricula',
  semestre INTEGER NOT NULL,
  ano INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Categories table
CREATE TABLE public.franqueado_categorias (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  categoria public.franqueado_categoria NOT NULL DEFAULT 'bronze',
  semestre INTEGER NOT NULL,
  ano INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, semestre, ano)
);

-- RLS for pontos_log
ALTER TABLE public.franqueado_pontos_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access on pontos_log"
  ON public.franqueado_pontos_log FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view own pontos_log"
  ON public.franqueado_pontos_log FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own pontos_log"
  ON public.franqueado_pontos_log FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- RLS for categorias
ALTER TABLE public.franqueado_categorias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access on categorias"
  ON public.franqueado_categorias FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view own categorias"
  ON public.franqueado_categorias FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can upsert own categorias"
  ON public.franqueado_categorias FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own categorias"
  ON public.franqueado_categorias FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
