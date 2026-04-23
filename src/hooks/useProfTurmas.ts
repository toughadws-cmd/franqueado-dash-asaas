import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { isHoliday } from '@/lib/brazilianHolidays';

export interface ProfTurma {
  id: string;
  escola_id: string;
  curso_id: string;
  nome: string;
  dias_semana: number[];
  horario_inicio: string | null;
  horario_fim: string | null;
  vagas: number;
  professor_id: string | null;
  data_inicio: string | null;
  status: string;
  aula_atual: number;
  total_aulas: number;
  observacoes: string | null;
  created_at: string;
}

export interface ProfTurmaAluno {
  id: string;
  turma_id: string;
  aluno_id: string;
  status: string;
  data_entrada: string;
  data_saida: string | null;
}

export interface ProfTurmaAula {
  id: string;
  turma_id: string;
  semana: number;
  data_aula: string;
  status: 'agendada' | 'realizada' | 'cancelada';
  topico: string | null;
  observacoes: string | null;
}

function generateAulaDates(dataInicio: string, diasSemana: number[], totalAulas: number): { semana: number; data_aula: string }[] {
  const result: { semana: number; data_aula: string }[] = [];
  if (!diasSemana.length || !totalAulas) return result;
  const sorted = [...diasSemana].sort((a, b) => a - b);
  const start = new Date(dataInicio + 'T00:00:00');
  const cursor = new Date(start);
  let count = 0;
  let safety = 0;
  while (count < totalAulas && safety < 2000) {
    const dow = cursor.getDay();
    if (sorted.includes(dow) && !isHoliday(cursor).holiday && cursor >= start) {
      count++;
      result.push({
        semana: Math.ceil(count / Math.max(sorted.length, 1)),
        data_aula: cursor.toISOString().slice(0, 10),
      });
    }
    cursor.setDate(cursor.getDate() + 1);
    safety++;
  }
  return result;
}

export function useProfTurmas(escolaId?: string | null) {
  const { isAdmin, escolaIds } = useAuth();
  const qc = useQueryClient();

  const { data: turmas = [], isLoading } = useQuery({
    queryKey: ['prof_turmas', escolaId, escolaIds],
    queryFn: async () => {
      let q = supabase.from('prof_turmas' as any).select('*').order('nome');
      if (escolaId) q = q.eq('escola_id', escolaId);
      else if (!isAdmin && escolaIds.length) q = q.in('escola_id', escolaIds);
      const { data, error } = await q;
      if (error) throw error;
      return (data as any) as ProfTurma[];
    },
  });

  const { data: turmaAlunos = [] } = useQuery({
    queryKey: ['prof_turma_alunos', turmas.map(t => t.id)],
    queryFn: async () => {
      if (!turmas.length) return [];
      const { data, error } = await supabase
        .from('prof_turma_alunos' as any)
        .select('*')
        .in('turma_id', turmas.map(t => t.id));
      if (error) throw error;
      return (data as any) as ProfTurmaAluno[];
    },
    enabled: turmas.length > 0,
  });

  const { data: aulas = [] } = useQuery({
    queryKey: ['prof_turma_aulas', turmas.map(t => t.id)],
    queryFn: async () => {
      if (!turmas.length) return [];
      const { data, error } = await supabase
        .from('prof_turma_aulas' as any)
        .select('*')
        .in('turma_id', turmas.map(t => t.id))
        .order('data_aula');
      if (error) throw error;
      return (data as any) as ProfTurmaAula[];
    },
    enabled: turmas.length > 0,
  });

  const createTurma = useMutation({
    mutationFn: async (input: Partial<ProfTurma> & { escola_id: string; curso_id: string; nome: string; dias_semana: number[]; data_inicio: string; total_aulas: number }) => {
      const { data: turma, error } = await supabase
        .from('prof_turmas' as any)
        .insert(input as any)
        .select()
        .single();
      if (error) throw error;
      const t = turma as any;
      const aulasGeradas = generateAulaDates(input.data_inicio, input.dias_semana, input.total_aulas);
      if (aulasGeradas.length) {
        const rows = aulasGeradas.map(a => ({ ...a, turma_id: t.id, status: 'agendada' }));
        const { error: e2 } = await supabase.from('prof_turma_aulas' as any).insert(rows as any);
        if (e2) throw e2;
      }
      return t;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prof_turmas'] });
      qc.invalidateQueries({ queryKey: ['prof_turma_aulas'] });
      toast.success('Turma criada com cronograma');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateTurma = useMutation({
    mutationFn: async ({ id, ...rest }: Partial<ProfTurma> & { id: string }) => {
      const { error } = await supabase.from('prof_turmas' as any).update(rest).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_turmas'] }); toast.success('Turma atualizada'); },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteTurma = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prof_turmas' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_turmas'] }); toast.success('Turma removida'); },
    onError: (e: any) => toast.error(e.message),
  });

  const addAlunoTurma = useMutation({
    mutationFn: async ({ turma_id, aluno_id }: { turma_id: string; aluno_id: string }) => {
      const { error } = await supabase.from('prof_turma_alunos' as any).insert({ turma_id, aluno_id } as any);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_turma_alunos'] }); toast.success('Aluno vinculado'); },
    onError: (e: any) => toast.error(e.message),
  });

  const removeAlunoTurma = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('prof_turma_alunos' as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_turma_alunos'] }); toast.success('Aluno removido da turma'); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateAula = useMutation({
    mutationFn: async ({ id, ...rest }: Partial<ProfTurmaAula> & { id: string }) => {
      const { error } = await supabase.from('prof_turma_aulas' as any).update(rest).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['prof_turma_aulas'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return {
    turmas, turmaAlunos, aulas, isLoading,
    createTurma, updateTurma, deleteTurma,
    addAlunoTurma, removeAlunoTurma, updateAula,
  };
}
