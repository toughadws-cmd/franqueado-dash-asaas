
ALTER TABLE public.matriculas
  ADD COLUMN nome_aluno text,
  ADD COLUMN cpf_aluno text,
  ADD COLUMN data_nascimento_aluno date;

CREATE UNIQUE INDEX idx_matriculas_cpf_aluno
  ON public.matriculas (cpf_aluno)
  WHERE cpf_aluno IS NOT NULL;
