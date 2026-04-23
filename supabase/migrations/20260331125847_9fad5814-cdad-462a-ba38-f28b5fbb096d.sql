CREATE OR REPLACE FUNCTION public.get_profiles_for_ranking()
RETURNS TABLE(user_id uuid, nome text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.user_id, p.nome, p.avatar_url
  FROM public.profiles p;
$$;