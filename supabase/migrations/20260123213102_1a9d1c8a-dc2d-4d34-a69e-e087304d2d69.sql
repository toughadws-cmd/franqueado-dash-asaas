-- 1. Criar tabela de relacionamento N:N entre usuários e escolas
CREATE TABLE public.usuario_escolas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  escola_id UUID NOT NULL REFERENCES public.escolas(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, escola_id)
);

-- 2. Habilitar RLS
ALTER TABLE public.usuario_escolas ENABLE ROW LEVEL SECURITY;

-- 3. Criar policies para usuario_escolas
CREATE POLICY "Admins can manage usuario_escolas"
ON public.usuario_escolas FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view their own escolas"
ON public.usuario_escolas FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- 4. Criar função para verificar se usuário tem acesso a uma escola específica
CREATE OR REPLACE FUNCTION public.user_has_escola_access(_user_id UUID, _escola_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuario_escolas
    WHERE user_id = _user_id
      AND escola_id = _escola_id
  )
$$;

-- 5. Criar função para listar escolas do usuário
CREATE OR REPLACE FUNCTION public.get_user_escolas(_user_id UUID)
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT escola_id
  FROM public.usuario_escolas
  WHERE user_id = _user_id
$$;

-- 6. Migrar dados existentes de profiles.escola_id para usuario_escolas
INSERT INTO public.usuario_escolas (user_id, escola_id)
SELECT user_id, escola_id
FROM public.profiles
WHERE escola_id IS NOT NULL
ON CONFLICT (user_id, escola_id) DO NOTHING;

-- 7. Atualizar RLS policy de escolas para usar nova função
DROP POLICY IF EXISTS "Gestores and secretarios can view their escola" ON public.escolas;
CREATE POLICY "Franqueados and consultores can view their escolas"
ON public.escolas FOR SELECT
TO authenticated
USING (
  id IN (SELECT * FROM public.get_user_escolas(auth.uid())) 
  OR public.has_role(auth.uid(), 'admin')
);

-- 8. Atualizar RLS policies de matriculas
DROP POLICY IF EXISTS "Gestores and secretarios can insert matriculas" ON public.matriculas;
CREATE POLICY "Franqueados and consultores can insert matriculas"
ON public.matriculas FOR INSERT
TO authenticated
WITH CHECK (
  public.user_has_escola_access(auth.uid(), escola_id) 
  AND registrado_por = auth.uid()
);

DROP POLICY IF EXISTS "Gestores can view and insert matriculas of their escola" ON public.matriculas;
CREATE POLICY "Franqueados and consultores can view matriculas of their escolas"
ON public.matriculas FOR SELECT
TO authenticated
USING (public.user_has_escola_access(auth.uid(), escola_id));

-- 9. Atualizar RLS policies de metas
DROP POLICY IF EXISTS "Gestores and secretarios can view their escola metas" ON public.metas;
CREATE POLICY "Franqueados and consultores can view their escolas metas"
ON public.metas FOR SELECT
TO authenticated
USING (public.user_has_escola_access(auth.uid(), escola_id));