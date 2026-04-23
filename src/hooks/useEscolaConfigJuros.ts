import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { ConfigJuros } from '@/lib/jurosCalc';

export interface EscolaConfigJurosRow extends ConfigJuros {
  escola_id: string;
  updated_at?: string;
}

export function useEscolaConfigJuros() {
  const { escolaIds, isAdmin } = useAuth();
  const qc = useQueryClient();

  const { data: configs = [], isLoading } = useQuery({
    queryKey: ['escola_config_juros', escolaIds, isAdmin],
    queryFn: async () => {
      if (!isAdmin && !escolaIds?.length) return [];
      let q = supabase.from('escola_config_juros' as any).select('*');
      if (!isAdmin && escolaIds?.length) {
        q = q.in('escola_id', escolaIds);
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as unknown as EscolaConfigJurosRow[];
    },
    enabled: isAdmin || !!escolaIds?.length,
  });

  const getConfig = (escolaId?: string | null): ConfigJuros | null => {
    if (!escolaId) return null;
    const row = configs.find(c => c.escola_id === escolaId);
    if (!row) return null;
    return {
      ativo: !!row.ativo,
      multa_percent: Number(row.multa_percent) || 0,
      juros_mensal_percent: Number(row.juros_mensal_percent) || 0,
      dias_carencia: Number(row.dias_carencia) || 0,
    };
  };

  const upsertConfig = useMutation({
    mutationFn: async (payload: { escola_id: string } & ConfigJuros) => {
      const { error } = await supabase
        .from('escola_config_juros' as any)
        .upsert(payload as any, { onConflict: 'escola_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['escola_config_juros'] });
      toast.success('Configuração de juros salva!');
    },
    onError: (e: any) => toast.error('Erro ao salvar: ' + (e?.message || '')),
  });

  return { configs, isLoading, getConfig, upsertConfig };
}
