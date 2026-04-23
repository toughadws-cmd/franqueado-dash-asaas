import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useFinanceiroHistorico(lancamentoId?: string) {
  const { data: historico = [], isLoading } = useQuery({
    queryKey: ['financeiro_historico', lancamentoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('financeiro_historico')
        .select('*')
        .eq('lancamento_id', lancamentoId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!lancamentoId,
  });

  return { historico, isLoading };
}
