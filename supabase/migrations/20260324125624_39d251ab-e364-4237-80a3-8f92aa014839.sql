ALTER TABLE public.turmas ALTER COLUMN max_alunos SET DEFAULT 10;
UPDATE public.turmas SET max_alunos = 10 WHERE max_alunos = 12;