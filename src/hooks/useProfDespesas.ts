import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface ProfDespesa {
  id: string;
  escola_id: string;
  descricao: string;
  categoria: string | null;
  favorecido: string | null;
  valor: number;
  valor_pago: number;
  data_vencimento: string;
  data_pagamento: string | null;
  pago: boolean;
  cancelado: boolean;
  forma_pagamento: string | null;
  observacoes: string | null;
}

export function useProfDespesas(escolaId?: string | null) {
  const { isAdmin, escolaIds } = useAuth();
  const qc = useQueryClient();

  const { data: despesas = [], isLoading } = useQuery({
    queryKey: ['prof_despesas', escolaId, escolaIds],
    queryFn: async () => {
      let q = supabase.from('prof_despesas' as any).select('*').order('data_vencimento');
      if (escolaId) q = q.eq('escola_id', escolaId);
      else if (!isAdmin && escolaIds.length) q = q.in('escola_id', escolaIds);
      const { data, error } = await q;
      if (error) throw error;
      return (data as any) as ProfDespesa[];
    },
  });

  const create = useMutation({
    mutationFn: async (input: Partial<ProfDespesa>) => {
      const { error } = await supabase.from('prof_despesas' as any).insert(input as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_despesas'] }); toast.success('Despesa lançada'); },
    onError: (e: any) => toast.error(e.message),
  });

  const update = useMutation({
    mutationFn: async ({ id, ...rest }: Partial<ProfDespesa> & { id: string }) => {
      const { error } = await supabase.from('prof_despesas' as any).update(rest).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_despesas'] }); toast.success('Atualizado'); },
    onError: (e: any) => toast.error(e.message),
  });

  const baixar = useMutation({
    mutationFn: async ({ id, valor_pago, forma_pagamento, data_pagamento }: { id: string; valor_pago: number; forma_pagamento: string; data_pagamento: string }) => {
      const { error } = await supabase
        .from('prof_despesas' as any)
        .update({ pago: true, valor_pago, forma_pagamento, data_pagamento } as any)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_despesas'] }); toast.success('Pagamento lançado'); },
    onError: (e: any) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prof_despesas' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_despesas'] }); toast.success('Removido'); },
    onError: (e: any) => toast.error(e.message),
  });

  return { despesas, isLoading, create, update, baixar, remove };
}
