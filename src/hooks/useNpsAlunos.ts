import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface NpsAluno {
  id: string;
  aluno_id: string;
  escola_id: string;
  token: string;
  recomendaria: boolean | null;
  nota_professor: number | null;
  nota_estrutura: number | null;
  nota_metodologia: number | null;
  aprende: boolean | null;
  respondido_at: string | null;
  whatsapp_enviado_at: string | null;
  created_by: string;
  created_at: string;
}

export function useNpsAlunos() {
  const queryClient = useQueryClient();

  const pesquisasQuery = useQuery({
    queryKey: ['nps_alunos'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('nps_alunos' as any)
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as NpsAluno[];
    },
  });

  const createPesquisa = useMutation({
    mutationFn: async ({ aluno_id, escola_id }: { aluno_id: string; escola_id: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');
      const { data, error } = await supabase
        .from('nps_alunos' as any)
        .insert({ aluno_id, escola_id, created_by: user.id } as any)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as NpsAluno;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps_alunos'] });
      toast.success('Pesquisa NPS criada!');
    },
    onError: () => toast.error('Erro ao criar pesquisa NPS'),
  });

  const deletePesquisa = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('nps_alunos' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps_alunos'] });
      toast.success('Pesquisa excluída!');
    },
    onError: () => toast.error('Erro ao excluir pesquisa'),
  });

  return { pesquisas: pesquisasQuery.data || [], isLoading: pesquisasQuery.isLoading, createPesquisa, deletePesquisa };
}
