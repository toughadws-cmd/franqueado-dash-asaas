
-- 1. livro_id na receita (item 10)
ALTER TABLE receitas ADD COLUMN livro_id uuid REFERENCES ped_livros(id);

-- 2. total_parcelas na receita (item 14)
ALTER TABLE receitas ADD COLUMN total_parcelas integer;

-- 3. Tabela entregas_livro (itens 15 e 16)
CREATE TABLE entregas_livro (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES escolas(id),
  aluno_id uuid NOT NULL REFERENCES alunos(id),
  livro_id uuid REFERENCES ped_livros(id),
  livro_nome text NOT NULL,
  valor_pago numeric DEFAULT 0,
  entregue boolean NOT NULL DEFAULT false,
  data_entrega date,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE entregas_livro ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access entregas_livro" ON entregas_livro FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage entregas_livro" ON entregas_livro FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));

-- 4. Tabela alertas_retencao (itens 17 e 18)
CREATE TABLE alertas_retencao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escola_id uuid NOT NULL REFERENCES escolas(id),
  aluno_id uuid NOT NULL REFERENCES alunos(id),
  tipo text NOT NULL,
  detalhes jsonb,
  status text NOT NULL DEFAULT 'pendente',
  resolvido_por uuid,
  resolvido_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE alertas_retencao ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins full access alertas_retencao" ON alertas_retencao FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Escola users can manage alertas_retencao" ON alertas_retencao FOR ALL TO authenticated
  USING (user_has_escola_access(auth.uid(), escola_id)) WITH CHECK (user_has_escola_access(auth.uid(), escola_id));
