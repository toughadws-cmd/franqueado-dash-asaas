
-- Fix FK constraints on entregas_livro.aluno_id to cascade on delete
ALTER TABLE public.entregas_livro DROP CONSTRAINT IF EXISTS entregas_livro_aluno_id_fkey;
ALTER TABLE public.entregas_livro ADD CONSTRAINT entregas_livro_aluno_id_fkey 
  FOREIGN KEY (aluno_id) REFERENCES public.alunos(id) ON DELETE CASCADE;

-- Fix FK constraints on feedback_administrativo.aluno_id to cascade on delete
ALTER TABLE public.feedback_administrativo DROP CONSTRAINT IF EXISTS feedback_administrativo_aluno_id_fkey;
ALTER TABLE public.feedback_administrativo ADD CONSTRAINT feedback_administrativo_aluno_id_fkey 
  FOREIGN KEY (aluno_id) REFERENCES public.alunos(id) ON DELETE CASCADE;

-- Fix FK constraints on alertas_retencao.aluno_id to cascade on delete
ALTER TABLE public.alertas_retencao DROP CONSTRAINT IF EXISTS alertas_retencao_aluno_id_fkey;
ALTER TABLE public.alertas_retencao ADD CONSTRAINT alertas_retencao_aluno_id_fkey 
  FOREIGN KEY (aluno_id) REFERENCES public.alunos(id) ON DELETE CASCADE;

-- Fix FK constraints on aluno_documentos.aluno_id to cascade on delete
ALTER TABLE public.aluno_documentos DROP CONSTRAINT IF EXISTS aluno_documentos_aluno_id_fkey;
ALTER TABLE public.aluno_documentos ADD CONSTRAINT aluno_documentos_aluno_id_fkey 
  FOREIGN KEY (aluno_id) REFERENCES public.alunos(id) ON DELETE CASCADE;
