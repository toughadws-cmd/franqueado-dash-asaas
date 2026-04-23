import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Conta chamados em aberto onde o usuário é solicitante OU responsável,
 * OU (se franqueado/admin) qualquer chamado das suas escolas.
 */
export function useChamadosPendentesCount() {
  const { user, escolaIds, isFranqueado, isAdmin } = useAuth();

  return useQuery({
    queryKey: ['chamados-pendentes-count', user?.id, escolaIds, isFranqueado, isAdmin],
    queryFn: async () => {
      if (!user) return 0;

      let q = supabase
        .from('chamados')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'aberto');

      if (isAdmin) {
        // admin: todos
      } else if (isFranqueado && escolaIds.length > 0) {
        q = q.in('escola_id', escolaIds);
      } else {
        q = q.or(`solicitante_id.eq.${user.id},responsavel_id.eq.${user.id}`);
      }

      const { count, error } = await q;
      if (error) return 0;
      return count || 0;
    },
    enabled: !!user,
    refetchInterval: 60_000,
  });
}
