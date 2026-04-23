ALTER TABLE contrato_templates ADD COLUMN is_global boolean NOT NULL DEFAULT false;

CREATE POLICY "Anyone can view global templates"
ON contrato_templates FOR SELECT TO authenticated
USING (is_global = true);