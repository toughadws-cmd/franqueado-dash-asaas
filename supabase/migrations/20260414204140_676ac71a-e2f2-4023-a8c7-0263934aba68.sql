
ALTER TABLE provas_pendentes ALTER COLUMN turma_id DROP NOT NULL;

-- Drop existing unique constraint
ALTER TABLE provas_pendentes DROP CONSTRAINT IF EXISTS provas_pendentes_turma_id_aluno_id_step_numero_key;

-- Unique index for entries WITHOUT turma
CREATE UNIQUE INDEX provas_pendentes_no_turma_unique 
  ON provas_pendentes (aluno_id, livro_id, step_numero) 
  WHERE turma_id IS NULL;

-- Unique constraint for entries WITH turma (NULLS NOT DISTINCT handles null turma_id)
ALTER TABLE provas_pendentes 
  ADD CONSTRAINT provas_pendentes_turma_aluno_step_unique 
  UNIQUE NULLS NOT DISTINCT (turma_id, aluno_id, step_numero);
