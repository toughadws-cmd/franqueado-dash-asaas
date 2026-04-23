import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export function useDespesas() {
  const { escolaIds, isAdmin, user } = useAuth();
  const queryClient = useQueryClient();

  const { data: despesas = [], isLoading } = useQuery({
    queryKey: ['despesas', escolaIds, isAdmin],
    queryFn: async () => {
      let query = supabase
        .from('despesas')
        .select('*')
        .eq('cancelado', false)
        .order('data_vencimento', { ascending: false });
      if (!isAdmin && escolaIds?.length) {
        query = query.in('escola_id', escolaIds);
      } else if (!isAdmin) {
        return [];
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: isAdmin || !!escolaIds?.length,
  });

  const createDespesa = useMutation({
    mutationFn: async (despesa: {
      escola_id: string;
      tipo: string;
      nome: string;
      valor: number;
      parcela_atual?: number;
      total_parcelas?: number;
      recorrente?: boolean;
      data_vencimento: string;
      data_pagamento?: string;
      pago?: boolean;
      mes_referencia: number;
      ano_referencia: number;
      observacoes?: string;
      favorecido?: string;
    }) => {
      const { data, error } = await supabase.from('despesas').insert(despesa as any).select().single();
      if (error) throw error;
      await supabase.from('financeiro_historico').insert({
        tipo: 'despesa',
        lancamento_id: data.id,
        escola_id: despesa.escola_id,
        acao: 'criacao',
        valor: despesa.valor,
        created_by: user?.id,
      } as any);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['despesas'] });
      toast.success('Despesa cadastrada!');
    },
    onError: () => toast.error('Erro ao cadastrar despesa'),
  });

  const updateDespesa = useMutation({
    mutationFn: async ({ id, ...updates }: { id: string; [key: string]: any }) => {
      const { error } = await supabase.from('despesas').update(updates).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['despesas'] });
      toast.success('Despesa atualizada!');
    },
    onError: () => toast.error('Erro ao atualizar despesa'),
  });

  const deleteDespesa = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('despesas').update({ cancelado: true }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['despesas'] });
      toast.success('Despesa cancelada!');
    },
    onError: () => toast.error('Erro ao cancelar despesa'),
  });

  const registrarPagamento = useMutation({
    mutationFn: async ({ id, valor, forma_pagamento, observacoes, data_pagamento }: {
      id: string; valor: number; forma_pagamento: string; observacoes?: string; data_pagamento?: string;
    }) => {
      const despesa = despesas.find(d => d.id === id);
      if (!despesa) throw new Error('Despesa não encontrada');

      const novoValorPago = Number(despesa.valor_pago || 0) + valor;
      const totalValor = Number(despesa.valor);
      const quitado = novoValorPago >= totalValor;
      const dataPag = data_pagamento || new Date().toISOString().split('T')[0];

      const { error } = await supabase.from('despesas').update({
        valor_pago: novoValorPago,
        forma_pagamento,
        pago: quitado,
        data_pagamento: quitado ? dataPag : despesa.data_pagamento,
      }).eq('id', id);
      if (error) throw error;

      await supabase.from('financeiro_historico').insert({
        tipo: 'despesa',
        lancamento_id: id,
        escola_id: despesa.escola_id,
        acao: 'pagamento',
        valor,
        forma_pagamento,
        observacoes,
        created_by: user?.id,
      } as any);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['despesas'] });
      queryClient.invalidateQueries({ queryKey: ['financeiro_historico'] });
      toast.success('Pagamento registrado!');
    },
    onError: () => toast.error('Erro ao registrar pagamento'),
  });

  return { despesas, isLoading, createDespesa, updateDespesa, deleteDespesa, registrarPagamento };
}
