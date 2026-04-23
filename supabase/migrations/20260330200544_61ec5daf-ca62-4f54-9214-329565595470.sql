
-- =====================================================
-- FIX 1: PROPOSTAS — Replace anon USING(true) with RPC
-- =====================================================

-- Remove the overly permissive anon SELECT policy
DROP POLICY IF EXISTS "Anyone can view proposta by token" ON public.propostas;

-- Create RPC for public token-based access (no auth required)
CREATE OR REPLACE FUNCTION public.get_proposta_by_token(p_token text)
RETURNS TABLE (
  id uuid,
  nome_cliente text,
  valor_mensalidade numeric,
  valor_material numeric,
  taxa_matricula numeric,
  valor_mensalidade_original numeric,
  valor_material_original numeric,
  taxa_matricula_original numeric,
  observacoes text,
  consultor_id uuid,
  visualizada boolean,
  escola_id uuid,
  curso text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, nome_cliente, valor_mensalidade, valor_material, taxa_matricula,
         valor_mensalidade_original, valor_material_original, taxa_matricula_original,
         observacoes, consultor_id, visualizada, escola_id, curso
  FROM public.propostas
  WHERE token = p_token
  LIMIT 1;
$$;

-- Create RPC to mark proposta as viewed (no auth required)
CREATE OR REPLACE FUNCTION public.mark_proposta_viewed(p_token text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.propostas SET visualizada = true WHERE token = p_token AND (visualizada IS NULL OR visualizada = false);
$$;

-- =====================================================
-- FIX 2: PROFILES — Scope SELECT to same-escola users
-- =====================================================

-- Remove the overly permissive SELECT policy
DROP POLICY IF EXISTS "Authenticated users can view profiles for ranking" ON public.profiles;

-- Add scoped replacement: own profile + same-escola users + admins (already covered by ALL policy)
CREATE POLICY "Users can view profiles in same escola"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.usuario_escolas ue1
    JOIN public.usuario_escolas ue2 ON ue1.escola_id = ue2.escola_id
    WHERE ue1.user_id = auth.uid()
      AND ue2.user_id = profiles.user_id
  )
);

-- =====================================================
-- FIX 3: CONTRATOS BUCKET — Make private
-- =====================================================

-- Make the contratos bucket private
UPDATE storage.buckets SET public = false WHERE id = 'contratos';

-- Remove the public/anon SELECT policy
DROP POLICY IF EXISTS "Anyone can view contratos files" ON storage.objects;

-- Keep authenticated escola-scoped SELECT
-- The existing "Escola users can view contratos" policy already covers authenticated access

-- =====================================================
-- FIX 4: ALUNO-DOCUMENTOS STORAGE — Add escola ownership check
-- =====================================================

-- Drop existing overly permissive policies
DROP POLICY IF EXISTS "Authenticated users can view aluno docs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload aluno docs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete aluno docs" ON storage.objects;

-- Helper function to check if user can access aluno documents by path
-- Path format: docs/{aluno_id}/{filename}
CREATE OR REPLACE FUNCTION public.user_can_access_aluno_by_path(file_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.alunos a
    WHERE a.id::text = split_part(file_path, '/', 2)
      AND (
        has_role(auth.uid(), 'admin')
        OR user_has_escola_access(auth.uid(), a.escola_id)
      )
  );
$$;

-- Recreate with escola ownership check
CREATE POLICY "Escola users can view aluno docs"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'aluno-documentos'
  AND public.user_can_access_aluno_by_path(name)
);

CREATE POLICY "Escola users can upload aluno docs"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'aluno-documentos'
  AND public.user_can_access_aluno_by_path(name)
);

CREATE POLICY "Escola users can delete aluno docs"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'aluno-documentos'
  AND public.user_can_access_aluno_by_path(name)
);
