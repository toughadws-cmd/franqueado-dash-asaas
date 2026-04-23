import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export function useEstoqueLivros() {
  const { escolaIds } = useAuth();
  const queryClient = useQueryClient();

  const { data: estoque = [], isLoading } = useQuery({
    queryKey: ['estoque_livros', escolaIds],
    queryFn: async () => {
      if (!escolaIds?.length) return [];
      const { data, error } = await supabase
        .from('estoque_livros')
        .select('*, ped_livros(nome, curso_id, ped_cursos(nome))')
        .in('escola_id', escolaIds);
      if (error) throw error;
      return data;
    },
    enabled: !!escolaIds?.length,
  });

  const upsertEstoque = useMutation({
    mutationFn: async ({ escola_id, livro_id, quantidade }: { escola_id: string; livro_id: string; quantidade: number }) => {
      const { error } = await supabase
        .from('estoque_livros')
        .upsert({ escola_id, livro_id, quantidade, updated_at: new Date().toISOString() }, { onConflict: 'escola_id,livro_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['estoque_livros'] });
    },
    onError: () => toast.error('Erro ao atualizar estoque'),
  });

  return { estoque, isLoading, upsertEstoque };
}
