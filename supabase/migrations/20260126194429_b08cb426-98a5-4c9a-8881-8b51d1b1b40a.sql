-- Add consultor_id column to matriculas table
ALTER TABLE public.matriculas 
ADD COLUMN consultor_id uuid REFERENCES public.profiles(user_id);

-- Create index for better query performance
CREATE INDEX idx_matriculas_consultor_id ON public.matriculas(consultor_id);