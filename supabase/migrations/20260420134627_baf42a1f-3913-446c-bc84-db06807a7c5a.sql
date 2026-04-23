CREATE OR REPLACE FUNCTION public.get_professors_by_escolas(_escola_ids uuid[])
 RETURNS TABLE(user_id uuid, nome text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT DISTINCT p.user_id, p.nome
  FROM public.usuario_escolas ue
  JOIN public.user_roles ur ON ur.user_id = ue.user_id
  JOIN public.profiles p ON p.user_id = ue.user_id
  WHERE ue.escola_id = ANY(_escola_ids)
    AND ur.role IN ('professor', 'coordenador_pedagogico')
    AND COALESCE(p.ativo, true) = true
$function$;