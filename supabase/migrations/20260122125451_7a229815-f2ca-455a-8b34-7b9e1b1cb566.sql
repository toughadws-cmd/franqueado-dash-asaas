-- Habilitar realtime para as tabelas principais
ALTER PUBLICATION supabase_realtime ADD TABLE public.matriculas;
ALTER PUBLICATION supabase_realtime ADD TABLE public.metas;
ALTER PUBLICATION supabase_realtime ADD TABLE public.escolas;
ALTER PUBLICATION supabase_realtime ADD TABLE public.livros;