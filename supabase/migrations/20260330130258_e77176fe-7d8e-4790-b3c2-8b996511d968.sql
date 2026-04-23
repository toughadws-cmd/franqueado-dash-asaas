
-- Add 'doacao' to ponto_tipo enum
ALTER TYPE public.ponto_tipo ADD VALUE IF NOT EXISTS 'doacao';

-- Create pontos_doacoes table
CREATE TABLE public.pontos_doacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pontos_log_id uuid REFERENCES public.franqueado_pontos_log(id) ON DELETE CASCADE NOT NULL,
  user_id uuid NOT NULL,
  titulo text NOT NULL,
  pontos integer NOT NULL,
  vista boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.pontos_doacoes ENABLE ROW LEVEL SECURITY;

-- Admins can insert donations
CREATE POLICY "Admins can insert pontos_doacoes"
ON public.pontos_doacoes
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Users can view their own donations
CREATE POLICY "Users can view own pontos_doacoes"
ON public.pontos_doacoes
FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

-- Users can update their own donations (to mark as vista)
CREATE POLICY "Users can update own pontos_doacoes"
ON public.pontos_doacoes
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());
