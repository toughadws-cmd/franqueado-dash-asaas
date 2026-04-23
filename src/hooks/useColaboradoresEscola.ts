import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface ColaboradorEscola {
  user_id: string;
  nome: string;
  email: string | null;
  avatar_url: string | null;
}

/**
 * Lista todos os colaboradores ativos vinculados às escolas do usuário atual.
 * Usado em diálogos onde precisamos selecionar um responsável (ex: chamados).
 */
export function useColaboradoresEscola() {
  const { escolaIds } = useAuth();

  return useQuery({
    queryKey: ['colaboradores-escola', escolaIds],
    queryFn: async (): Promise<ColaboradorEscola[]> => {
      if (!escolaIds || escolaIds.length === 0) return [];

      const { data: vinculos, error: vErr } = await supabase
        .from('usuario_escolas')
        .select('user_id')
        .in('escola_id', escolaIds);
      if (vErr) throw vErr;

      const userIds = Array.from(new Set((vinculos || []).map((v: any) => v.user_id)));
      if (userIds.length === 0) return [];

      const { data: profiles, error: pErr } = await supabase
        .from('profiles')
        .select('user_id, nome, email, avatar_url, ativo')
        .in('user_id', userIds);
      if (pErr) throw pErr;

      return (profiles || [])
        .filter((p: any) => p.ativo !== false)
        .map((p: any) => ({
          user_id: p.user_id,
          nome: p.nome || p.email || 'Colaborador',
          email: p.email,
          avatar_url: p.avatar_url,
        }))
        .sort((a, b) => a.nome.localeCompare(b.nome));
    },
    enabled: escolaIds.length > 0,
    staleTime: 60 * 1000,
  });
}
