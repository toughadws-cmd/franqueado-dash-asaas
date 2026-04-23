ALTER TABLE turma_aulas ADD COLUMN is_extra boolean NOT NULL DEFAULT false;
ALTER TABLE turma_aulas ADD COLUMN observacao_extra text;
ALTER TABLE turma_aulas ADD COLUMN aula_original_id uuid REFERENCES turma_aulas(id);