CREATE OR REPLACE FUNCTION public.get_users_by_escolas(_escola_ids uuid[])
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT user_id
  FROM public.usuario_escolas
  WHERE escola_id = ANY(_escola_ids)
$$;