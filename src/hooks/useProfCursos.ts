import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface ProfCurso {
  id: string;
  escola_id: string;
  nome: string;
  descricao: string | null;
  carga_horaria: number | null;
  ativo: boolean;
  valor_mensalidade: number;
  valor_matricula: number;
  parcelas_padrao: number;
  dia_vencimento: number;
  dias_semana: number[];
  horario_inicio: string | null;
  horario_fim: string | null;
  carga_horaria_aula: number;
  created_at: string;
}

export interface ProfMaterial {
  id: string;
  curso_id: string;
  nome: string;
  ordem: number;
}

export function useProfCursos(escolaId?: string | null) {
  const { isAdmin, escolaIds } = useAuth();
  const qc = useQueryClient();

  const { data: cursos = [], isLoading } = useQuery({
    queryKey: ['prof_cursos', escolaId, escolaIds],
    queryFn: async () => {
      let q = supabase.from('prof_cursos' as any).select('*').order('nome');
      if (escolaId) q = q.eq('escola_id', escolaId);
      else if (!isAdmin && escolaIds.length) q = q.in('escola_id', escolaIds);
      const { data, error } = await q;
      if (error) throw error;
      return (data as any) as ProfCurso[];
    },
  });

  const { data: materiais = [] } = useQuery({
    queryKey: ['prof_materiais', cursos.map(c => c.id)],
    queryFn: async () => {
      if (!cursos.length) return [];
      const { data, error } = await supabase
        .from('prof_materiais' as any)
        .select('*')
        .in('curso_id', cursos.map(c => c.id))
        .order('ordem');
      if (error) throw error;
      return (data as any) as ProfMaterial[];
    },
    enabled: cursos.length > 0,
  });

  const upsertCurso = useMutation({
    mutationFn: async (curso: Partial<ProfCurso> & { id?: string; escola_id: string; nome: string }) => {
      const { id, ...rest } = curso;
      if (id) {
        const { error } = await supabase.from('prof_cursos' as any).update(rest).eq('id', id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('prof_cursos' as any).insert(rest as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_cursos'] });
      toast.success('Curso salvo');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteCurso = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prof_cursos' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_cursos'] });
      toast.success('Curso removido');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const addMaterial = useMutation({
    mutationFn: async ({ curso_id, nome, ordem }: { curso_id: string; nome: string; ordem: number }) => {
      const { error } = await supabase.from('prof_materiais' as any).insert({ curso_id, nome, ordem } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_materiais'] });
      toast.success('Material adicionado');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteMaterial = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prof_materiais' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_materiais'] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return { cursos, materiais, isLoading, upsertCurso, deleteCurso, addMaterial, deleteMaterial };
}
