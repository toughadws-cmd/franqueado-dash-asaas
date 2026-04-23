import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const STORAGE_KEY = 'notificacoes_admin_last_visit';

export function useNewDevicesCount(enabled: boolean) {
  const location = useLocation();

  // Mark visit when navigating to /notificacoes-admin
  useEffect(() => {
    if (enabled && location.pathname === '/notificacoes-admin') {
      localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    }
  }, [location.pathname, enabled]);

  return useQuery({
    queryKey: ['new-devices-count'],
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const lastVisit = localStorage.getItem(STORAGE_KEY);
      const since = lastVisit || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      const [pwa, push] = await Promise.all([
        supabase
          .from('pwa_installs')
          .select('user_id', { count: 'exact', head: true })
          .gt('created_at', since),
        supabase
          .from('push_subscriptions')
          .select('user_id', { count: 'exact', head: true })
          .gt('created_at', since),
      ]);

      return (pwa.count ?? 0) + (push.count ?? 0);
    },
  });
}
