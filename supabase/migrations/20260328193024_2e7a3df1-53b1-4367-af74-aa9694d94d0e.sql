
CREATE TABLE fivecard_pagamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mes integer NOT NULL,
  ano integer NOT NULL,
  consultor_id uuid NOT NULL,
  consultor_nome text NOT NULL,
  valor numeric NOT NULL DEFAULT 0,
  total_matriculas integer NOT NULL DEFAULT 0,
  pago boolean NOT NULL DEFAULT false,
  data_pagamento date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(mes, ano)
);
ALTER TABLE fivecard_pagamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access fivecard_pagamentos" ON fivecard_pagamentos
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
