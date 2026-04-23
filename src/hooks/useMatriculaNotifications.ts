import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export interface MatriculaNotification {
  id: string;
  consultorNome: string;
  escolaNome: string;
  nomeAluno: string | null;
  createdAt: string;
  timeAgo: string;
}

const STORAGE_KEY = 'matricula_notif_last_read';
const MAX_NOTIFICATIONS = 20;

export function useMatriculaNotifications() {
  const [notifications, setNotifications] = useState<MatriculaNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastReadRef = useRef<string>(localStorage.getItem(STORAGE_KEY) || new Date(0).toISOString());

  const recalcUnread = useCallback((notifs: MatriculaNotification[], lastRead: string) => {
    const count = notifs.filter(n => n.createdAt > lastRead).length;
    setUnreadCount(count);
  }, []);

  const markAllRead = useCallback(() => {
    const now = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, now);
    lastReadRef.current = now;
    setUnreadCount(0);
  }, []);

  // Refresh timeAgo every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setNotifications(prev =>
        prev.map(n => ({
          ...n,
          timeAgo: formatDistanceToNow(new Date(n.createdAt), { addSuffix: true, locale: ptBR }),
        }))
      );
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const channel = supabase
      .channel('matriculas-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'matriculas' },
        async (payload) => {
          const row = payload.new as any;

          // Fetch consultor name and escola name in parallel
          const [consultorRes, escolaRes] = await Promise.all([
            row.consultor_id
              ? supabase.from('profiles').select('nome').eq('user_id', row.consultor_id).single()
              : Promise.resolve({ data: null }),
            supabase.from('escolas').select('nome').eq('id', row.escola_id).single(),
          ]);

          const notification: MatriculaNotification = {
            id: row.id,
            consultorNome: consultorRes.data?.nome || 'Consultor',
            escolaNome: escolaRes.data?.nome || 'Escola',
            nomeAluno: row.nome_aluno || null,
            createdAt: row.created_at,
            timeAgo: formatDistanceToNow(new Date(row.created_at), { addSuffix: true, locale: ptBR }),
          };

          setNotifications(prev => {
            const updated = [notification, ...prev].slice(0, MAX_NOTIFICATIONS);
            recalcUnread(updated, lastReadRef.current);
            return updated;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [recalcUnread]);

  return { notifications, unreadCount, markAllRead };
}
