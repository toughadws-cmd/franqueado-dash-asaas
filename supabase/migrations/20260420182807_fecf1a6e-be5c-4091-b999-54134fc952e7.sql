-- Receitas (37k linhas)
CREATE INDEX IF NOT EXISTS idx_receitas_escola_id        ON public.receitas(escola_id);
CREATE INDEX IF NOT EXISTS idx_receitas_aluno_id         ON public.receitas(aluno_id);
CREATE INDEX IF NOT EXISTS idx_receitas_data_vencimento  ON public.receitas(data_vencimento);
CREATE INDEX IF NOT EXISTS idx_receitas_pago             ON public.receitas(pago);
CREATE INDEX IF NOT EXISTS idx_receitas_mes_ano          ON public.receitas(ano_referencia, mes_referencia);

-- Despesas
CREATE INDEX IF NOT EXISTS idx_despesas_escola_id        ON public.despesas(escola_id);
CREATE INDEX IF NOT EXISTS idx_despesas_data_vencimento  ON public.despesas(data_vencimento);

-- Alunos
CREATE INDEX IF NOT EXISTS idx_alunos_escola_id          ON public.alunos(escola_id);
CREATE INDEX IF NOT EXISTS idx_alunos_status             ON public.alunos(status);

-- Turmas
CREATE INDEX IF NOT EXISTS idx_turmas_escola_id          ON public.turmas(escola_id);
CREATE INDEX IF NOT EXISTS idx_turmas_professor_id       ON public.turmas(professor_id);
CREATE INDEX IF NOT EXISTS idx_turmas_status             ON public.turmas(status);

-- Turma_alunos
CREATE INDEX IF NOT EXISTS idx_turma_alunos_turma_id     ON public.turma_alunos(turma_id);
CREATE INDEX IF NOT EXISTS idx_turma_alunos_aluno_id     ON public.turma_alunos(aluno_id);

-- Turma_aulas (9k) -- coluna real é data_prevista
CREATE INDEX IF NOT EXISTS idx_turma_aulas_turma_id       ON public.turma_aulas(turma_id);
CREATE INDEX IF NOT EXISTS idx_turma_aulas_data_prevista  ON public.turma_aulas(data_prevista);
CREATE INDEX IF NOT EXISTS idx_turma_aulas_status         ON public.turma_aulas(status);

-- Presencas
CREATE INDEX IF NOT EXISTS idx_presencas_turma_id        ON public.presencas(turma_id);
CREATE INDEX IF NOT EXISTS idx_presencas_aluno_id        ON public.presencas(aluno_id);
CREATE INDEX IF NOT EXISTS idx_presencas_data_aula       ON public.presencas(data_aula);

-- Financeiro historico (48k)
CREATE INDEX IF NOT EXISTS idx_fin_hist_escola_id        ON public.financeiro_historico(escola_id);
CREATE INDEX IF NOT EXISTS idx_fin_hist_lancamento_id    ON public.financeiro_historico(lancamento_id);
CREATE INDEX IF NOT EXISTS idx_fin_hist_created_at       ON public.financeiro_historico(created_at);

-- Login logs (44k)
CREATE INDEX IF NOT EXISTS idx_login_logs_user           ON public.login_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_login_logs_escola         ON public.login_logs(escola_id);
CREATE INDEX IF NOT EXISTS idx_login_logs_created_at     ON public.login_logs(created_at);

-- Audit logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_user           ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at     ON public.audit_logs(created_at);

-- Usuario_escolas (junction crítica para RLS)
CREATE INDEX IF NOT EXISTS idx_usuario_escolas_user      ON public.usuario_escolas(user_id);
CREATE INDEX IF NOT EXISTS idx_usuario_escolas_escola    ON public.usuario_escolas(escola_id);