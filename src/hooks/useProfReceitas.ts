import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface ProfReceita {
  id: string;
  escola_id: string;
  aluno_id: string | null;
  tipo: string;
  descricao: string;
  valor: number;
  valor_pago: number;
  desconto: number;
  juros: number;
  data_vencimento: string;
  data_pagamento: string | null;
  pago: boolean;
  cancelado: boolean;
  forma_pagamento: string | null;
  parcela_atual: number | null;
  total_parcelas: number | null;
  mes_referencia: number | null;
  ano_referencia: number | null;
  observacoes: string | null;
}

export function useProfReceitas(escolaId?: string | null) {
  const { isAdmin, escolaIds } = useAuth();
  const qc = useQueryClient();

  const { data: receitas = [], isLoading } = useQuery({
    queryKey: ['prof_receitas', escolaId, escolaIds],
    queryFn: async () => {
      let q = supabase.from('prof_receitas' as any).select('*').order('data_vencimento');
      if (escolaId) q = q.eq('escola_id', escolaId);
      else if (!isAdmin && escolaIds.length) q = q.in('escola_id', escolaIds);
      const { data, error } = await q;
      if (error) throw error;
      return (data as any) as ProfReceita[];
    },
  });

  const create = useMutation({
    mutationFn: async (input: Partial<ProfReceita>) => {
      const { error } = await supabase.from('prof_receitas' as any).insert(input as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_receitas'] }); toast.success('Receita lançada'); },
    onError: (e: any) => toast.error(e.message),
  });

  const update = useMutation({
    mutationFn: async ({ id, ...rest }: Partial<ProfReceita> & { id: string }) => {
      const { error } = await supabase.from('prof_receitas' as any).update(rest).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_receitas'] }); toast.success('Atualizado'); },
    onError: (e: any) => toast.error(e.message),
  });

  const baixar = useMutation({
    mutationFn: async ({ id, valor_pago, forma_pagamento, data_pagamento }: { id: string; valor_pago: number; forma_pagamento: string; data_pagamento: string }) => {
      const { error } = await supabase
        .from('prof_receitas' as any)
        .update({ pago: true, valor_pago, forma_pagamento, data_pagamento } as any)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_receitas'] }); toast.success('Recebimento lançado'); },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prof_receitas' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_receitas'] }); toast.success('Removido'); },
    onError: (e: any) => toast.error(e.message),
  });

  return { receitas, isLoading, create, update, baixar, remove };
}
