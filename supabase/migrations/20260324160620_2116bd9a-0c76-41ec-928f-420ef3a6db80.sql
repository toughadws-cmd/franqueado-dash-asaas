
-- Add new columns to receitas
ALTER TABLE receitas ADD COLUMN valor_pago numeric NOT NULL DEFAULT 0;
ALTER TABLE receitas ADD COLUMN forma_pagamento text;
ALTER TABLE receitas ADD COLUMN cancelado boolean NOT NULL DEFAULT false;

-- Add new columns to despesas
ALTER TABLE despesas ADD COLUMN valor_pago numeric NOT NULL DEFAULT 0;
ALTER TABLE despesas ADD COLUMN forma_pagamento text;
ALTER TABLE despesas ADD COLUMN cancelado boolean NOT NULL DEFAULT false;
ALTER TABLE despesas ADD COLUMN favorecido text;

-- Migrate existing data
UPDATE receitas SET valor_pago = valor WHERE pago = true;
UPDATE despesas SET valor_pago = valor WHERE pago = true;

-- Create financeiro_historico table
CREATE TABLE public.financeiro_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL,
  lancamento_id uuid NOT NULL,
  escola_id uuid NOT NULL REFERENCES escolas(id),
  acao text NOT NULL,
  valor numeric,
  forma_pagamento text,
  observacoes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.financeiro_historico ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access financeiro_historico"
  ON public.financeiro_historico FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Escola users can manage financeiro_historico"
  ON public.financeiro_historico FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id))
  WITH CHECK (user_has_escola_access(auth.uid(), escola_id));
