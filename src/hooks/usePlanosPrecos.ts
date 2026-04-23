import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface PlanoPreco {
  id: string;
  escola_id: string;
  nome: string;
  tipo: 'mensalidade_material' | 'all_inclusive';
  valor_mensalidade: number | null;
  valor_material: number | null;
  valor_parcela_unica: number | null;
  quantidade_parcelas: number;
  valor_mensalidade_original: number | null;
  valor_material_parcelas: number;
  dia_vencimento: number | null;
  percentual_desconto: number | null;
  ativo: boolean;
  aluno_id: string | null;
  created_at: string;
  updated_at: string;
}

export function usePlanosPrecos() {
  const { escolaIds } = useAuth();
  const qc = useQueryClient();

  const { data: planos = [], isLoading } = useQuery({
    queryKey: ['planos_precos', escolaIds],
    queryFn: async () => {
      if (!escolaIds?.length) return [];
      const { data, error } = await supabase
        .from('planos_precos')
        .select('*')
        .in('escola_id', escolaIds)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as PlanoPreco[];
    },
    enabled: !!escolaIds?.length,
  });

  const planosGerais = planos.filter(p => !p.aluno_id);

  const createPlano = useMutation({
    mutationFn: async (plano: Omit<PlanoPreco, 'id' | 'created_at' | 'updated_at'>) => {
      const { error } = await supabase.from('planos_precos').insert(plano as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['planos_precos'] }); toast.success('Plano criado!'); },
    onError: (e: any) => toast.error(e.message),
  });

  const updatePlano = useMutation({
    mutationFn: async ({ id, ...data }: Partial<PlanoPreco> & { id: string }) => {
      const { error } = await supabase.from('planos_precos').update(data as any).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['planos_precos'] }); toast.success('Plano atualizado!'); },
    onError: (e: any) => toast.error(e.message),
  });

  const deletePlano = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('planos_precos').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['planos_precos'] }); toast.success('Plano removido!'); },
    onError: (e: any) => toast.error(e.message),
  });

  return { planos, planosGerais, isLoading, createPlano, updatePlano, deletePlano };
}
