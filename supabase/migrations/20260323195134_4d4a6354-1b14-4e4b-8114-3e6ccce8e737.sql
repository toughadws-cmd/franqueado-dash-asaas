ALTER TABLE planos_precos ADD COLUMN valor_mensalidade_original numeric DEFAULT NULL;
ALTER TABLE planos_precos ADD COLUMN valor_material_parcelas integer DEFAULT 1;
ALTER TABLE planos_precos ADD COLUMN dia_vencimento integer DEFAULT NULL;
ALTER TABLE planos_precos ADD COLUMN percentual_desconto numeric DEFAULT NULL;