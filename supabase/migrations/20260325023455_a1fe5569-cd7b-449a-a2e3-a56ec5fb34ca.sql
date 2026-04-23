
-- Add new columns to sf_lancamentos
ALTER TABLE sf_lancamentos ADD COLUMN IF NOT EXISTS valor_pago numeric NOT NULL DEFAULT 0;
ALTER TABLE sf_lancamentos ADD COLUMN IF NOT EXISTS forma_pagamento text;
ALTER TABLE sf_lancamentos ADD COLUMN IF NOT EXISTS observacoes text;
ALTER TABLE sf_lancamentos ADD COLUMN IF NOT EXISTS recorrente boolean NOT NULL DEFAULT false;
ALTER TABLE sf_lancamentos ADD COLUMN IF NOT EXISTS num_parcelas integer NOT NULL DEFAULT 1;

-- Create sf_pagamentos table
CREATE TABLE IF NOT EXISTS sf_pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lancamento_id uuid NOT NULL REFERENCES sf_lancamentos(id) ON DELETE CASCADE,
  empresa_id uuid NOT NULL REFERENCES sf_empresas(id) ON DELETE CASCADE,
  valor numeric NOT NULL DEFAULT 0,
  forma_pagamento text,
  data_pagamento date NOT NULL DEFAULT CURRENT_DATE,
  observacoes text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE sf_pagamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access sf_pagamentos" ON sf_pagamentos
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));

-- Create sf_lancamento_parcelas table
CREATE TABLE IF NOT EXISTS sf_lancamento_parcelas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lancamento_id uuid NOT NULL REFERENCES sf_lancamentos(id) ON DELETE CASCADE,
  numero_parcela integer NOT NULL DEFAULT 1,
  valor numeric NOT NULL DEFAULT 0,
  data_vencimento date NOT NULL,
  data_pagamento date,
  valor_pago numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pendente',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE sf_lancamento_parcelas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins full access sf_lancamento_parcelas" ON sf_lancamento_parcelas
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'))
  WITH CHECK (has_role(auth.uid(), 'admin'));
