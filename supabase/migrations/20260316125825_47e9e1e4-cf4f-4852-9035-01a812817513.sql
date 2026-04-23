ALTER TABLE public.escolas
ADD COLUMN IF NOT EXISTS estado text,
ADD COLUMN IF NOT EXISTS regiao text;