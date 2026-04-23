
-- Add bloqueada column to escolas
ALTER TABLE public.escolas ADD COLUMN bloqueada boolean NOT NULL DEFAULT false;

-- Create escola_assinaturas table
CREATE TABLE public.escola_assinaturas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  valor_mensalidade numeric NOT NULL DEFAULT 0,
  dia_vencimento integer NOT NULL DEFAULT 10,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(escola_id)
);
ALTER TABLE public.escola_assinaturas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access escola_assinaturas" ON public.escola_assinaturas FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Create escola_assinatura_pagamentos table
CREATE TABLE public.escola_assinatura_pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  mes integer NOT NULL,
  ano integer NOT NULL,
  valor numeric NOT NULL DEFAULT 0,
  data_pagamento date,
  pago boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz DEFAULT now(),
  UNIQUE(escola_id, mes, ano)
);
ALTER TABLE public.escola_assinatura_pagamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access escola_assinatura_pagamentos" ON public.escola_assinatura_pagamentos FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
