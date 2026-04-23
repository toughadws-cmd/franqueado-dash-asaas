-- Add image and message columns to sons table
ALTER TABLE public.sons 
ADD COLUMN imagem_url text,
ADD COLUMN mensagem text;