-- Add optional columns for enrollment fee and monthly fee
ALTER TABLE public.matriculas 
ADD COLUMN taxa_matricula numeric DEFAULT NULL,
ADD COLUMN mensalidade numeric DEFAULT NULL;

-- Add comments for documentation
COMMENT ON COLUMN public.matriculas.taxa_matricula IS 'Optional enrollment fee';
COMMENT ON COLUMN public.matriculas.mensalidade IS 'Optional monthly fee';