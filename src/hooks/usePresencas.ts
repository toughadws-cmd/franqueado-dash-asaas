import { useState, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface Presenca {
  id: string;
  turma_id: string;
  aluno_id: string;
  data_aula: string;
  presente: boolean;
  tipo: string;
  observacao: string | null;
  registrado_por: string | null;
  created_at: string;
}

export const usePresencas = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  // Filtro local que controla a query reativa do React Query
  const [filter, setFilter] = useState<{ turmaId?: string; escolaIds?: string[] } | null>(null);

  const { data: presencas = [], isLoading: loading } = useQuery({
    queryKey: ['presencas', filter?.turmaId, filter?.escolaIds],
    queryFn: async () => {
      if (!filter) return [];
      const { turmaId, escolaIds } = filter;

      if (turmaId) {
        const { data } = await supabase
          .from('presencas')
          .select('*')
          .eq('turma_id', turmaId)
          .order('data_aula', { ascending: false });
        return (data || []) as Presenca[];
      }

      if (escolaIds && escolaIds.length > 0) {
        const { data: turmas } = await supabase
          .from('turmas')
          .select('id')
          .in('escola_id', escolaIds);
        if (!turmas || turmas.length === 0) return [];
        const turmaIds = turmas.map(t => t.id);
        const { data } = await supabase
          .from('presencas')
          .select('*')
          .in('turma_id', turmaIds)
          .order('data_aula', { ascending: false });
        return (data || []) as Presenca[];
      }

      const { data } = await supabase
        .from('presencas')
        .select('*')
        .order('data_aula', { ascending: false });
      return (data || []) as Presenca[];
    },
    enabled: filter !== null,
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  });

  // API mantida: chamar fetchPresencas(...) ativa/atualiza o filtro
  const fetchPresencas = useCallback(async (turmaId?: string, escolaIds?: string[]) => {
    setFilter({ turmaId, escolaIds });
  }, []);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['presencas'] });

  const registerPresenca = async (data: {
    turma_id: string; aluno_id: string; data_aula: string;
    presente: boolean; tipo?: string; observacao?: string; registrado_por: string
  }) => {
    const insertData = { ...data, tipo: data.tipo || (data.presente ? 'presente' : 'falta') };
    const { error } = await supabase.from('presencas').insert(insertData as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    invalidate();
    return { error: null };
  };

  const bulkRegisterPresenca = async (records: {
    turma_id: string; aluno_id: string; data_aula: string;
    presente: boolean; tipo?: string; observacao?: string; registrado_por: string
  }[]) => {
    const insertData = records.map(r => ({ ...r, tipo: r.tipo || (r.presente ? 'presente' : 'falta') }));
    const { error } = await supabase.from('presencas').insert(insertData as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    toast({ title: 'Presenças registradas' });
    invalidate();
    return { error: null };
  };

  /**
   * Idempotent retroactive attendance entry: deletes any existing record
   * for the same (turma_id, aluno_id, data_aula) tuple and inserts the new one.
   */
  const bulkUpsertPresenca = async (records: {
    turma_id: string; aluno_id: string; data_aula: string;
    presente: boolean; tipo?: string; observacao?: string; registrado_por: string
  }[]) => {
    if (records.length === 0) return { error: null };

    const groups = new Map<string, { turma_id: string; aluno_id: string; datas: string[] }>();
    for (const r of records) {
      const k = `${r.turma_id}::${r.aluno_id}`;
      const g = groups.get(k) || { turma_id: r.turma_id, aluno_id: r.aluno_id, datas: [] };
      g.datas.push(r.data_aula);
      groups.set(k, g);
    }
    for (const g of groups.values()) {
      const { error: delErr } = await supabase
        .from('presencas')
        .delete()
        .eq('turma_id', g.turma_id)
        .eq('aluno_id', g.aluno_id)
        .in('data_aula', g.datas);
      if (delErr) {
        toast({ title: 'Erro ao limpar registros antigos', description: delErr.message, variant: 'destructive' });
        return { error: delErr };
      }
    }

    const insertData = records.map(r => ({ ...r, tipo: r.tipo || (r.presente ? 'presente' : 'falta') }));
    const { error } = await supabase.from('presencas').insert(insertData as any);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    invalidate();
    return { error: null };
  };

  return { presencas, loading, fetchPresencas, registerPresenca, bulkRegisterPresenca, bulkUpsertPresenca };
};
