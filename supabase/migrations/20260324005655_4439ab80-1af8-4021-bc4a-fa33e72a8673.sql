
-- Create escola_bloqueios table
CREATE TABLE public.escola_bloqueios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  data_inicio date NOT NULL,
  data_fim date NOT NULL,
  tipo text NOT NULL DEFAULT 'feriado_municipal',
  nome text NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.escola_bloqueios ENABLE ROW LEVEL SECURITY;

-- Admin full access
CREATE POLICY "Admins full access escola_bloqueios"
ON public.escola_bloqueios
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Escola users can manage
CREATE POLICY "Escola users can manage escola_bloqueios"
ON public.escola_bloqueios
FOR ALL
TO authenticated
USING (public.user_has_escola_access(auth.uid(), escola_id))
WITH CHECK (public.user_has_escola_access(auth.uid(), escola_id));
