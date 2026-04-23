
-- Make the anon UPDATE policy more restrictive by dropping and recreating
DROP POLICY "Anyone can vote NPS via token" ON public.reunioes_franqueados;

-- Anon can only select to find by token
-- The actual NPS vote will go through an edge function with service role
-- So we don't need anon UPDATE at all
