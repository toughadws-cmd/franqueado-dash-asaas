-- Tabela chamados
CREATE TABLE public.chamados (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  escola_id uuid NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  descricao text NOT NULL,
  solicitante_id uuid NOT NULL,
  responsavel_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'aberto',
  concluido_em timestamptz,
  concluido_por uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_chamados_escola ON public.chamados(escola_id);
CREATE INDEX idx_chamados_responsavel ON public.chamados(responsavel_id);
CREATE INDEX idx_chamados_solicitante ON public.chamados(solicitante_id);
CREATE INDEX idx_chamados_status ON public.chamados(status);

ALTER TABLE public.chamados ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Chamados visíveis a colaboradores da escola"
ON public.chamados FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR user_has_escola_access(auth.uid(), escola_id)
);

CREATE POLICY "Colaboradores podem criar chamados na sua escola"
ON public.chamados FOR INSERT
WITH CHECK (
  solicitante_id = auth.uid()
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR user_has_escola_access(auth.uid(), escola_id)
  )
);

CREATE POLICY "Solicitante, responsável, franqueado ou admin podem atualizar"
ON public.chamados FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR solicitante_id = auth.uid()
  OR responsavel_id = auth.uid()
  OR (
    has_role(auth.uid(), 'franqueado'::app_role)
    AND user_has_escola_access(auth.uid(), escola_id)
  )
);

CREATE POLICY "Admin ou franqueado podem deletar"
ON public.chamados FOR DELETE
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR (
    has_role(auth.uid(), 'franqueado'::app_role)
    AND user_has_escola_access(auth.uid(), escola_id)
  )
);

CREATE TRIGGER update_chamados_updated_at
BEFORE UPDATE ON public.chamados
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Tabela chamado_comentarios
CREATE TABLE public.chamado_comentarios (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chamado_id uuid NOT NULL REFERENCES public.chamados(id) ON DELETE CASCADE,
  autor_id uuid NOT NULL,
  tipo text NOT NULL DEFAULT 'comentario',
  texto text,
  responsavel_anterior uuid,
  responsavel_novo uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_chamado_comentarios_chamado ON public.chamado_comentarios(chamado_id);

ALTER TABLE public.chamado_comentarios ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Comentários visíveis a quem vê o chamado"
ON public.chamado_comentarios FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.chamados c
    WHERE c.id = chamado_id
      AND (
        has_role(auth.uid(), 'admin'::app_role)
        OR user_has_escola_access(auth.uid(), c.escola_id)
      )
  )
);

CREATE POLICY "Colaboradores da escola podem inserir comentários"
ON public.chamado_comentarios FOR INSERT
WITH CHECK (
  autor_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.chamados c
    WHERE c.id = chamado_id
      AND (
        has_role(auth.uid(), 'admin'::app_role)
        OR user_has_escola_access(auth.uid(), c.escola_id)
      )
  )
);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.chamados;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chamado_comentarios;

-- Categoria nos feedbacks administrativos
ALTER TABLE public.feedback_administrativo
ADD COLUMN categoria text NOT NULL DEFAULT 'administrativo';