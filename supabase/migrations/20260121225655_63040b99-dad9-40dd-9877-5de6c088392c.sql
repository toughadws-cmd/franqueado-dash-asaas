-- Create metas table for monthly goals per school
CREATE TABLE public.metas (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  mes integer NOT NULL CHECK (mes >= 1 AND mes <= 12),
  ano integer NOT NULL CHECK (ano >= 2020 AND ano <= 2100),
  valor integer NOT NULL CHECK (valor >= 0),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid NOT NULL,
  UNIQUE (escola_id, mes, ano)
);

-- Enable RLS
ALTER TABLE public.metas ENABLE ROW LEVEL SECURITY;

-- Admin can do everything on metas
CREATE POLICY "Admins can do everything on metas"
ON public.metas
FOR ALL
USING (has_role(auth.uid(), 'admin'))
WITH CHECK (has_role(auth.uid(), 'admin'));

-- Gestores and secretarios can view metas of their school
CREATE POLICY "Gestores and secretarios can view their escola metas"
ON public.metas
FOR SELECT
USING (escola_id = get_user_escola_id(auth.uid()));

-- Create trigger for updated_at
CREATE TRIGGER update_metas_updated_at
BEFORE UPDATE ON public.metas
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();