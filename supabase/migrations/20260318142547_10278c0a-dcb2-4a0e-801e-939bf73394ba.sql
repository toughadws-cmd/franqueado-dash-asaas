
-- 1. comissao_config table
CREATE TABLE public.comissao_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  consultor_id uuid NOT NULL,
  valor_comissao numeric NOT NULL DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(escola_id, consultor_id)
);

ALTER TABLE public.comissao_config ENABLE ROW LEVEL SECURITY;

-- 2. comissao_pagamentos table
CREATE TABLE public.comissao_pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  consultor_id uuid NOT NULL,
  mes integer NOT NULL,
  ano integer NOT NULL,
  valor_total numeric NOT NULL DEFAULT 0,
  pago boolean NOT NULL DEFAULT false,
  data_pagamento date,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.comissao_pagamentos ENABLE ROW LEVEL SECURITY;

-- 3. updated_at trigger for comissao_config
CREATE TRIGGER update_comissao_config_updated_at
  BEFORE UPDATE ON public.comissao_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. RLS for comissao_config
CREATE POLICY "Admins full access comissao_config"
ON public.comissao_config FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Franqueados manage comissao_config"
ON public.comissao_config FOR ALL TO authenticated
USING (has_role(auth.uid(), 'franqueado'::app_role) AND user_has_escola_access(auth.uid(), escola_id))
WITH CHECK (has_role(auth.uid(), 'franqueado'::app_role) AND user_has_escola_access(auth.uid(), escola_id));

CREATE POLICY "Consultores view own comissao_config"
ON public.comissao_config FOR SELECT TO authenticated
USING (consultor_id = auth.uid());

-- 5. RLS for comissao_pagamentos
CREATE POLICY "Admins full access comissao_pagamentos"
ON public.comissao_pagamentos FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Franqueados manage comissao_pagamentos"
ON public.comissao_pagamentos FOR ALL TO authenticated
USING (has_role(auth.uid(), 'franqueado'::app_role) AND user_has_escola_access(auth.uid(), escola_id))
WITH CHECK (has_role(auth.uid(), 'franqueado'::app_role) AND user_has_escola_access(auth.uid(), escola_id));

CREATE POLICY "Consultores view own comissao_pagamentos"
ON public.comissao_pagamentos FOR SELECT TO authenticated
USING (consultor_id = auth.uid());
