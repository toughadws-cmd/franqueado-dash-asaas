-- Função que retorna métricas agregadas por professor de toda a rede
CREATE OR REPLACE FUNCTION public.get_ranking_professores_data(_date_from timestamptz DEFAULT NULL)
RETURNS TABLE (
  user_id uuid,
  total_presencas int,
  total_presentes int,
  total_provas int,
  soma_notas numeric,
  soma_listening numeric,
  soma_speaking numeric,
  soma_reading numeric,
  soma_overview numeric,
  count_listening int,
  total_alunos int,
  alunos_ativos int,
  unique_feedback_steps int,
  total_steps_esperados int
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH prof_turmas AS (
    SELECT t.id AS turma_id, t.professor_id, t.livro_id
    FROM public.turmas t
    WHERE t.professor_id IS NOT NULL
  ),
  pres AS (
    SELECT pt.professor_id,
           COUNT(*)::int AS total_presencas,
           COUNT(*) FILTER (WHERE p.presente)::int AS total_presentes
    FROM public.presencas p
    JOIN prof_turmas pt ON pt.turma_id = p.turma_id
    WHERE _date_from IS NULL OR p.data_aula >= _date_from::date
    GROUP BY pt.professor_id
  ),
  prov AS (
    SELECT pt.professor_id,
           COUNT(*)::int AS total_provas,
           COALESCE(SUM(pp.nota), 0)::numeric AS soma_notas,
           COALESCE(SUM(pp.nota_listening), 0)::numeric AS soma_listening,
           COALESCE(SUM(pp.nota_speaking), 0)::numeric AS soma_speaking,
           COALESCE(SUM(pp.nota_reading), 0)::numeric AS soma_reading,
           COALESCE(SUM(pp.nota_overview), 0)::numeric AS soma_overview,
           COUNT(*) FILTER (WHERE pp.nota_listening IS NOT NULL)::int AS count_listening
    FROM public.provas_pendentes pp
    JOIN prof_turmas pt ON pt.turma_id = pp.turma_id
    WHERE pp.corrigido = true
      AND (_date_from IS NULL OR pp.created_at >= _date_from)
    GROUP BY pt.professor_id
  ),
  alu AS (
    SELECT pt.professor_id,
           COUNT(DISTINCT a.id)::int AS total_alunos,
           COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'ativo')::int AS alunos_ativos
    FROM public.turma_alunos ta
    JOIN prof_turmas pt ON pt.turma_id = ta.turma_id
    JOIN public.alunos a ON a.id = ta.aluno_id
    GROUP BY pt.professor_id
  ),
  fb AS (
    SELECT pt.professor_id,
           COUNT(DISTINCT (f.turma_id::text || '-' || f.aula_numero::text))::int AS unique_feedback_steps
    FROM public.turma_aula_feedback f
    JOIN prof_turmas pt ON pt.turma_id = f.turma_id
    WHERE _date_from IS NULL OR f.created_at >= _date_from
    GROUP BY pt.professor_id
  ),
  steps_exp AS (
    SELECT pt.professor_id,
           COALESCE(SUM(COALESCE(pl.total_aulas, 20)), 0)::int AS total_steps_esperados
    FROM prof_turmas pt
    LEFT JOIN public.ped_livros pl ON pl.id = pt.livro_id
    GROUP BY pt.professor_id
  )
  SELECT
    p.user_id,
    COALESCE(pres.total_presencas, 0),
    COALESCE(pres.total_presentes, 0),
    COALESCE(prov.total_provas, 0),
    COALESCE(prov.soma_notas, 0),
    COALESCE(prov.soma_listening, 0),
    COALESCE(prov.soma_speaking, 0),
    COALESCE(prov.soma_reading, 0),
    COALESCE(prov.soma_overview, 0),
    COALESCE(prov.count_listening, 0),
    COALESCE(alu.total_alunos, 0),
    COALESCE(alu.alunos_ativos, 0),
    COALESCE(fb.unique_feedback_steps, 0),
    COALESCE(steps_exp.total_steps_esperados, 0)
  FROM public.profiles p
  JOIN public.user_roles ur ON ur.user_id = p.user_id AND ur.role = 'professor'
  LEFT JOIN pres ON pres.professor_id = p.user_id
  LEFT JOIN prov ON prov.professor_id = p.user_id
  LEFT JOIN alu ON alu.professor_id = p.user_id
  LEFT JOIN fb ON fb.professor_id = p.user_id
  LEFT JOIN steps_exp ON steps_exp.professor_id = p.user_id
  WHERE COALESCE(p.ativo, true) = true;
$$;

GRANT EXECUTE ON FUNCTION public.get_ranking_professores_data(timestamptz) TO authenticated;