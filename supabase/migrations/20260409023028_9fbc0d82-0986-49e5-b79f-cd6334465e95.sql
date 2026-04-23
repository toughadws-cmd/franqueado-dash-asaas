
ALTER TABLE public.treinamentos
  ADD COLUMN tipo text NOT NULL DEFAULT 'geral',
  ADD COLUMN escola_ids uuid[] DEFAULT NULL;
