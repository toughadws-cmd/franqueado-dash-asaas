ALTER TABLE public.reposicoes
  ADD COLUMN IF NOT EXISTS tipo_cobranca text NOT NULL DEFAULT 'gratuita',
  ADD COLUMN IF NOT EXISTS valor numeric(10,2),
  ADD COLUMN IF NOT EXISTS data_vencimento date,
  ADD COLUMN IF NOT EXISTS receita_id uuid REFERENCES public.receitas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS livro_id uuid REFERENCES public.ped_livros(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_reposicoes_aluno_livro_tipo
  ON public.reposicoes (aluno_id, livro_id, tipo_cobranca);