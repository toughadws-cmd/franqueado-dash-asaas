import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface ProfPresenca {
  id: string;
  turma_id: string;
  aluno_id: string;
  data_aula: string;
  status: 'presente' | 'falta' | 'justificada';
  observacoes: string | null;
}

export function useProfPresencas(turmaId?: string | null) {
  const qc = useQueryClient();

  const { data: presencas = [], isLoading } = useQuery({
    queryKey: ['prof_presencas', turmaId],
    queryFn: async () => {
      if (!turmaId) return [];
      const { data, error } = await supabase
        .from('prof_presencas' as any)
        .select('*')
        .eq('turma_id', turmaId);
      if (error) throw error;
      return (data as any) as ProfPresenca[];
    },
    enabled: !!turmaId,
  });

  const lancarChamada = useMutation({
    mutationFn: async ({ turma_id, data_aula, registros, aula_id }: {
      turma_id: string;
      data_aula: string;
      registros: { aluno_id: string; status: 'presente' | 'falta' | 'justificada' }[];
      aula_id?: string;
    }) => {
      // Apaga registros anteriores dessa data/turma
      await supabase.from('prof_presencas' as any).delete().eq('turma_id', turma_id).eq('data_aula', data_aula);
      if (registros.length) {
        const rows = registros.map(r => ({ turma_id, data_aula, aluno_id: r.aluno_id, status: r.status }));
        const { error } = await supabase.from('prof_presencas' as any).insert(rows as any);
        if (error) throw error;
      }
      if (aula_id) {
        await supabase.from('prof_turma_aulas' as any).update({ status: 'realizada' } as any).eq('id', aula_id);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_presencas'] });
      qc.invalidateQueries({ queryKey: ['prof_turma_aulas'] });
      toast.success('Chamada salva');
    },
    onError: (e: any) => toast.error(e.message),
  });

  return { presencas, isLoading, lancarChamada };
}
