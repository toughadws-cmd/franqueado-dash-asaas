import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface NpsPesquisa {
  id: string;
  franqueado_user_id: string;
  escola_id: string | null;
  token: string;
  respondido_at: string | null;
  nota_pedagogico: number | null;
  nota_comercial: number | null;
  nota_marketing: number | null;
  nota_satisfacao_marca: number | null;
  created_by: string;
  created_at: string;
}

export function useNpsPesquisas() {
  const queryClient = useQueryClient();

  const pesquisasQuery = useQuery({
    queryKey: ['nps_pesquisas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nps_pesquisas')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as NpsPesquisa[];
    },
  });

  const createPesquisa = useMutation({
    mutationFn: async ({ franqueado_user_id, escola_id }: { franqueado_user_id: string; escola_id?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');

      const { data, error } = await supabase
        .from('nps_pesquisas')
        .insert({
          franqueado_user_id,
          escola_id: escola_id || null,
          created_by: user.id,
        })
        .select()
        .single();
      if (error) throw error;
      return data as NpsPesquisa;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps_pesquisas'] });
      toast.success('Pesquisa NPS criada!');
    },
    onError: () => toast.error('Erro ao criar pesquisa NPS'),
  });

  const deletePesquisas = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase
        .from('nps_pesquisas')
        .delete()
        .in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps_pesquisas'] });
      toast.success('Pesquisas excluídas!');
    },
    onError: () => toast.error('Erro ao excluir pesquisas'),
  });

  return { ...pesquisasQuery, createPesquisa, deletePesquisas };
}
