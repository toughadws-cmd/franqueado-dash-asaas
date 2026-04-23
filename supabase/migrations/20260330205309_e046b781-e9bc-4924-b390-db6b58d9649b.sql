
DROP VIEW IF EXISTS public.matriculas_ranking;

CREATE VIEW public.matriculas_ranking AS
  SELECT id, escola_id, data_matricula, livro_id, consultor_id, is_placeholder
  FROM public.matriculas;
