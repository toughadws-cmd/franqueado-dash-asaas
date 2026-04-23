
-- Create crm_webhook_tokens table
CREATE TABLE public.crm_webhook_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(16), 'hex'),
  nome text,
  ativo boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.crm_webhook_tokens ENABLE ROW LEVEL SECURITY;

-- Admins: full access
CREATE POLICY "Admins can do everything on crm_webhook_tokens"
  ON public.crm_webhook_tokens FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Franqueados: CRUD on their escolas
CREATE POLICY "Franqueados can manage their escola tokens"
  ON public.crm_webhook_tokens FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'franqueado') AND public.user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (public.has_role(auth.uid(), 'franqueado') AND public.user_has_escola_access(auth.uid(), escola_id));
