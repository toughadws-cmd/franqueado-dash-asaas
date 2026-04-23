ALTER TABLE public.provas_pendentes 
ADD COLUMN IF NOT EXISTS conceito_listening text,
ADD COLUMN IF NOT EXISTS conceito_speaking text;