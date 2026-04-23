import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { isHoliday, isBlockedDate, type EscolaBloqueio } from '@/lib/brazilianHolidays';
import { addDays, subDays, format } from 'date-fns';

export interface Turma {
  id: string;
  nome: string;
  escola_id: string;
  curso_id: string | null;
  livro_id: string | null;
  professor_id: string | null;
  aula_atual: number;
  status: 'aberta' | 'finalizada';
  horario: string | null;
  dias_semana: string | null;
  max_alunos: number | null;
  data_inicio: string | null;
  turma_anterior_id: string | null;
  observacoes: string | null;
  encerrada_por: string | null;
  encerrada_em: string | null;
  created_at: string;
}

export interface TurmaAluno {
  id: string;
  turma_id: string;
  aluno_id: string;
  status: string;
  data_entrada: string | null;
  data_saida: string | null;
  motivo_saida: string | null;
  livro_id: string | null;
  step_entrada: number | null;
}

export interface TurmaAula {
  id: string;
  turma_id: string;
  semana_numero: number;
  step_numero: number;
  data_prevista: string;
  data_realizada: string | null;
  status: string; // agendada, realizada, cancelada, reagendada
  motivo_cancelamento: string | null;
  aula_reagendada_id: string | null;
  feedback: string | null;
  created_at: string;
}

export interface Professor {
  user_id: string;
  nome: string;
}

// Cross-course book transition map
const CROSS_COURSE_TRANSITIONS: Record<string, string> = {
  'Adventure Three': 'Connect Two',
  'Connect Four': 'Explore One',
  'Discover Three': 'Explore One',
  'Explore Three': 'Infinity One',
};

const DIA_MAP: Record<string, number> = { 'Seg': 1, 'Ter': 2, 'Qua': 3, 'Qui': 4, 'Sex': 5, 'Sáb': 6 };

/**
 * Generate 22 class dates starting from dataInicio on the given weekday,
 * skipping holidays and school blocks.
 */
export function generateClassDates(dataInicio: Date, diaSemana: string, bloqueios: EscolaBloqueio[] = [], totalAulas: number = 22): Date[] {
  const dates: Date[] = [];
  let current = new Date(dataInicio);
  
  while (dates.length < totalAulas) {
    const holidayCheck = isHoliday(current);
    const blockCheck = isBlockedDate(current, bloqueios);
    if (!holidayCheck.holiday && !blockCheck.blocked) {
      dates.push(new Date(current));
    }
    current = addDays(current, 7);
  }
  return dates;
}

export const useTurmas = () => {
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [turmaAlunos, setTurmaAlunos] = useState<TurmaAluno[]>([]);
  const [turmaAulas, setTurmaAulas] = useState<TurmaAula[]>([]);
  const [professores, setProfessores] = useState<Professor[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { escolaIds, user, isProfessor, isCoordenadorPedagogico, isAdmin, isFranqueado, isAdm } = useAuth();

  const fetchTurmas = useCallback(async () => {
    setLoading(true);
    let query = supabase.from('turmas').select('*').order('nome');
    if (escolaIds.length > 0) query = query.in('escola_id', escolaIds);

    // Paralelizar turmas + turma_alunos (não dependem entre si)
    const [turmasRes, taRes] = await Promise.all([
      query,
      supabase.from('turma_alunos').select('*'),
    ]);

    let allTurmas = (turmasRes.data || []) as Turma[];
    if (isProfessor && !isCoordenadorPedagogico && !isAdmin && !isFranqueado && !isAdm && user) {
      allTurmas = allTurmas.filter(t => t.professor_id === user.id);
    }
    setTurmas(allTurmas);
    if (taRes.data) setTurmaAlunos(taRes.data as TurmaAluno[]);

    // Fetch turma_aulas — agora usando o índice idx_turma_aulas_turma_id, paginado
    const turmaIds = allTurmas.map(t => t.id);
    if (turmaIds.length > 0) {
      let allAulas: TurmaAula[] = [];
      const batchSize = 50;
      for (let i = 0; i < turmaIds.length; i += batchSize) {
        const batch = turmaIds.slice(i, i + batchSize);
        let from = 0;
        const pageSize = 1000;
        while (true) {
          const { data: aulas } = await supabase
            .from('turma_aulas')
            .select('*')
            .in('turma_id', batch)
            .order('semana_numero')
            .range(from, from + pageSize - 1);
          if (aulas) allAulas = allAulas.concat(aulas as TurmaAula[]);
          if (!aulas || aulas.length < pageSize) break;
          from += pageSize;
        }
      }
      setTurmaAulas(allAulas);
    }

    setLoading(false);
  }, [escolaIds, isProfessor, isCoordenadorPedagogico, isAdmin, isFranqueado, user]);

  const fetchProfessores = useCallback(async () => {
    if (escolaIds.length > 0) {
      const { data } = await supabase.rpc('get_professors_by_escolas', { _escola_ids: escolaIds });
      if (data) setProfessores(data as Professor[]);
    } else {
      // Admin global: buscar todos os professores ativos
      const { data: roles } = await supabase.from('user_roles').select('user_id').in('role', ['professor', 'coordenador_pedagogico']);
      const profUserIds = roles?.map(r => r.user_id) || [];
      if (profUserIds.length > 0) {
        const { data } = await supabase.from('profiles').select('user_id, nome').in('user_id', profUserIds).eq('ativo', true);
        if (data) setProfessores(data as Professor[]);
      }
    }
  }, [escolaIds]);

  useEffect(() => { fetchTurmas(); fetchProfessores(); }, [fetchTurmas, fetchProfessores]);

  /** Generate turma_aulas records for a turma */
  const generateAulasCalendar = async (turmaId: string, dataInicio: Date, diaSemana: string, bloqueios: EscolaBloqueio[] = [], totalAulas: number = 22, startSemana: number = 1, livroId?: string) => {
    const numSemanas = totalAulas - startSemana + 1;
    if (numSemanas <= 0) return { error: null };
    const dates = generateClassDates(dataInicio, diaSemana, bloqueios, numSemanas);

    // Fetch all units from ped_unidades ordered by ordem
    let unidadesList: { ordem: number; tipo: string }[] = [];
    if (livroId) {
      const { data: unidades } = await supabase
        .from('ped_unidades')
        .select('ordem, tipo')
        .eq('livro_id', livroId)
        .order('ordem', { ascending: true });
      if (unidades) unidadesList = unidades as any[];
    }

    // Build rows: iterate semanas, use ped_unidades to determine step vs extra
    let stepCounter = 0;
    // Count how many steps were already in previous semanas (for existing turmas)
    if (startSemana > 1) {
      for (let s = 1; s < startSemana; s++) {
        const unidade = unidadesList.find(u => u.ordem === s - 1);
        if (!unidade || unidade.tipo === 'normal') stepCounter++;
      }
    }

    const rows = dates.map((d, i) => {
      const semanaNum = startSemana + i;
      const unidade = unidadesList.find(u => u.ordem === semanaNum - 1);
      // Only mark as extra if we have ped_unidades data AND the unit is explicitly non-normal
      const isExtra = unidadesList.length > 0 && unidade ? unidade.tipo !== 'normal' : false;
      
      let stepNum = 0;
      if (!isExtra) {
        stepCounter++;
        stepNum = stepCounter;
      }

      return {
        turma_id: turmaId,
        semana_numero: semanaNum,
        step_numero: stepNum,
        data_prevista: d.toISOString().split('T')[0],
        status: 'agendada',
        is_extra: isExtra,
      };
    });
    if (rows.length > 0) {
      const { error } = await supabase.from('turma_aulas').insert(rows as any);
      if (error) {
        console.error('Erro ao gerar calendário:', error);
        return { error };
      }
    }
    return { error: null };
  };

  const createTurma = async (data: Partial<Turma>, bloqueios: EscolaBloqueio[] = [], totalAulas: number = 22, startStep: number = 1) => {
    const { data: inserted, error } = await supabase.from('turmas').insert(data as any).select().single();
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error, data: null }; }
    
    if (inserted && startStep > 1 && data.data_inicio) {
      // Generate retroactive history for semanas 1 to startStep-1
      const startDate = new Date(data.data_inicio + 'T12:00:00');
      
      // Fetch all units from ped_unidades
      let unidadesList: { ordem: number; tipo: string }[] = [];
      if (data.livro_id) {
        const { data: unidades } = await supabase
          .from('ped_unidades')
          .select('ordem, tipo')
          .eq('livro_id', data.livro_id)
          .order('ordem', { ascending: true });
        if (unidades) unidadesList = unidades as any[];
      }

      const pastRows = [];
      let stepCounter = 0;
      for (let semana = 1; semana < startStep; semana++) {
        const weeksBack = startStep - semana;
        const retroDate = subDays(startDate, weeksBack * 7);
        const dateStr = retroDate.toISOString().split('T')[0];
        const unidade = unidadesList.find(u => u.ordem === semana - 1);
        // Only mark as extra if we have structure data AND the unit is explicitly non-normal
        const isExtra = unidadesList.length > 0 && unidade ? unidade.tipo !== 'normal' : false;
        
        let stepNum = 0;
        if (!isExtra) {
          stepCounter++;
          stepNum = stepCounter;
        }

        pastRows.push({
          turma_id: inserted.id,
          semana_numero: semana,
          step_numero: stepNum,
          data_prevista: dateStr,
          data_realizada: dateStr,
          status: 'realizada',
          is_extra: isExtra,
        });
      }
      if (pastRows.length > 0) {
        const { error: histError } = await supabase.from('turma_aulas').insert(pastRows as any);
        if (histError) {
          console.error('Erro ao gerar histórico retroativo:', histError);
          // Delete the turma since calendar failed
          await supabase.from('turmas').delete().eq('id', inserted.id);
          toast({ title: 'Erro ao criar turma', description: 'Falha ao gerar histórico. Tente novamente.', variant: 'destructive' });
          return { error: histError, data: null };
        }
      }
    }

    // Auto-generate calendar for future steps (startStep onwards)
    if (inserted && data.data_inicio && data.dias_semana) {
      const startDate = new Date(data.data_inicio + 'T12:00:00');
      const { error: calError } = await generateAulasCalendar(inserted.id, startDate, data.dias_semana, bloqueios, totalAulas, startStep, data.livro_id || undefined);
      if (calError) {
        // Delete the turma since calendar failed
        await supabase.from('turmas').delete().eq('id', inserted.id);
        toast({ title: 'Erro ao criar turma', description: 'Falha ao gerar calendário. Tente novamente.', variant: 'destructive' });
        return { error: calError, data: null };
      }
    }
    
    toast({ title: 'Turma criada' }); 
    fetchTurmas(); 
    return { error: null, data: inserted };
  };

  const updateTurma = async (id: string, data: Partial<Turma>) => {
    const { error } = await supabase.from('turmas').update(data as any).eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchTurmas(); return { error: null };
  };

  const deleteTurma = async (id: string) => {
    const { error } = await supabase.from('turmas').delete().eq('id', id);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchTurmas(); return { error: null };
  };

  const addAlunoToTurma = async (turmaId: string, alunoId: string, stepEntrada?: number) => {
    const turma = turmas.find(t => t.id === turmaId);
    const count = turmaAlunos.filter(ta => ta.turma_id === turmaId && ta.status === 'ativo').length;
    const maxAlunos = turma?.max_alunos || 20;
    if (count >= maxAlunos) {
      toast({ title: 'Turma lotada', description: `Capacidade máxima de ${maxAlunos} alunos atingida.`, variant: 'destructive' });
      return { error: 'capacity' };
    }

    // Check if there's an existing inactive record for this student+class pair
    const { data: existing } = await supabase
      .from('turma_alunos')
      .select('id, status')
      .eq('turma_id', turmaId)
      .eq('aluno_id', alunoId)
      .maybeSingle();

    if (existing && existing.status === 'ativo') {
      toast({ title: 'Aluno já está nesta turma' });
      return { error: 'already_active' };
    }

    if (existing) {
      // Reactivate existing record
      const { error } = await supabase.from('turma_alunos')
        .update({ status: 'ativo', data_saida: null, motivo_saida: null, step_entrada: stepEntrada || null } as any)
        .eq('id', existing.id);
      if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
      await supabase.from('alunos').update({ aguardando_turma: false } as any).eq('id', alunoId);
      toast({ title: 'Aluno readicionado à turma' });
      fetchTurmas(); return { error: null };
    }

    // Insert new record
    const insertData: any = { 
      turma_id: turmaId, 
      aluno_id: alunoId, 
      status: 'ativo',
      step_entrada: stepEntrada || null,
      livro_id: turma?.livro_id || null,
    };
    const { error } = await supabase.from('turma_alunos').insert(insertData);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    await supabase.from('alunos').update({ aguardando_turma: false } as any).eq('id', alunoId);
    fetchTurmas(); return { error: null };
  };

  const removeAlunoFromTurma = async (turmaId: string, alunoId: string, motivo?: string) => {
    const { error } = await supabase.from('turma_alunos')
      .update({ status: 'desistente', data_saida: new Date().toISOString().split('T')[0], motivo_saida: motivo || 'Removido' } as any)
      .eq('turma_id', turmaId)
      .eq('aluno_id', alunoId);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    fetchTurmas(); return { error: null };
  };

  /** Transfer student between turmas */
  const transferAluno = async (alunoId: string, turmaOrigemId: string, turmaDestinoId: string, motivo: string) => {
    // Close in origin
    await supabase.from('turma_alunos')
      .update({ status: 'transferido', data_saida: new Date().toISOString().split('T')[0], motivo_saida: motivo } as any)
      .eq('turma_id', turmaOrigemId)
      .eq('aluno_id', alunoId);
    
    // Add to destination
    const destTurma = turmas.find(t => t.id === turmaDestinoId);
    await supabase.from('turma_alunos').insert({
      turma_id: turmaDestinoId,
      aluno_id: alunoId,
      status: 'ativo',
      livro_id: destTurma?.livro_id || null,
    } as any);
    
    toast({ title: 'Aluno transferido' });
    fetchTurmas();
  };

  /** Cancel a scheduled class */
  const cancelarAula = async (aulaId: string, motivo: string) => {
    const { error } = await supabase.from('turma_aulas')
      .update({ status: 'cancelada', motivo_cancelamento: motivo } as any)
      .eq('id', aulaId);
    if (error) toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Aula cancelada' }); fetchTurmas(); }
  };

  /** Reschedule a class to a new date, optionally with new time/professor.
   * - Aulas extras (is_extra): apenas atualiza a data_prevista da própria (sem substituta).
   * - reorganizarFuturas (default false): se true, empurra todas as aulas futuras +7 dias após criar a substituta.
   * - Se false, apenas cria a substituta na nova data sem mexer no resto do cronograma.
   */
  const reagendarAula = async (aulaId: string, novaData: string, novoHorario?: string, novoProfessor?: string, bloqueios: EscolaBloqueio[] = [], reorganizarFuturas: boolean = false) => {
    const aula = turmaAulas.find(a => a.id === aulaId);
    if (!aula) { toast({ title: 'Erro', description: 'Aula não encontrada', variant: 'destructive' }); return; }

    // Aula extra: apenas troca a data, sem criar substituta
    if ((aula as any).is_extra === true) {
      const updateData: any = { data_prevista: novaData };
      if (novoHorario) updateData.observacao_extra = `Horário: ${novoHorario}`;
      if (novoProfessor) updateData.professor_override_id = novoProfessor;
      const { error } = await supabase.from('turma_aulas').update(updateData).eq('id', aulaId);
      if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
      toast({ title: 'Aula extra reagendada' });
      fetchTurmas();
      return;
    }

    // Mark original as reagendada
    await supabase.from('turma_aulas')
      .update({ status: 'reagendada' } as any)
      .eq('id', aulaId);

    // Create replacement aula linked to original
    const insertData: any = {
      turma_id: aula.turma_id,
      step_numero: aula.step_numero,
      semana_numero: aula.semana_numero,
      data_prevista: novaData,
      status: 'agendada',
      aula_reagendada_id: aulaId,
      aula_original_id: aulaId,
    };
    if (novoHorario) insertData.observacao_extra = `Horário: ${novoHorario}`;
    if (novoProfessor) insertData.professor_override_id = novoProfessor;
    await supabase.from('turma_aulas').insert(insertData);

    if (!reorganizarFuturas) {
      toast({ title: 'Aula reagendada', description: 'Apenas esta aula foi movida.' });
      fetchTurmas();
      return;
    }

    // Reorganize future scheduled aulas: fill the gap left by the rescheduled class
    const futureAulas = turmaAulas
      .filter(a => a.turma_id === aula.turma_id && a.status === 'agendada' && a.data_prevista > aula.data_prevista && !(a as any).is_extra)
      .sort((a, b) => a.data_prevista.localeCompare(b.data_prevista));

    // The first future aula takes the original's date slot, subsequent ones follow weekly
    let nextDate = new Date(aula.data_prevista + 'T12:00:00');
    for (const futureAula of futureAulas) {
      // Skip holidays and blocked dates
      while (isHoliday(nextDate).holiday || isBlockedDate(nextDate, bloqueios).blocked) {
        nextDate = addDays(nextDate, 7);
      }
      const newDateStr = nextDate.toISOString().split('T')[0];
      if (newDateStr !== futureAula.data_prevista) {
        await supabase.from('turma_aulas')
          .update({ data_prevista: newDateStr } as any)
          .eq('id', futureAula.id);
      }
      nextDate = addDays(nextDate, 7);
    }

    toast({ title: 'Aula reagendada', description: 'Cronograma futuro reorganizado.' });
    fetchTurmas();
  };

  /** Reorganiza as aulas futuras (status agendada, data >= hoje, não extras) para o novo dia da semana,
   *  mantendo a sequência de step_numero e pulando feriados/bloqueios. */
  const reorganizarCronogramaDia = async (
    turmaId: string,
    novoDiaSemana: string,
    bloqueios: EscolaBloqueio[] = []
  ) => {
    const targetDow = DIA_MAP[novoDiaSemana];
    if (targetDow === undefined) {
      toast({ title: 'Dia inválido', variant: 'destructive' });
      return { error: 'invalid_day' };
    }

    const hojeStr = new Date().toISOString().split('T')[0];
    const futuras = turmaAulas
      .filter(a => a.turma_id === turmaId && a.status === 'agendada' && a.data_prevista >= hojeStr && !(a as any).is_extra)
      .sort((a, b) => a.semana_numero - b.semana_numero);

    if (futuras.length === 0) {
      toast({ title: 'Cronograma atualizado', description: 'Sem aulas futuras para reorganizar.' });
      return { error: null };
    }

    // Próxima ocorrência do novo dia da semana a partir de hoje
    let cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    while (cursor.getDay() !== targetDow) {
      cursor = addDays(cursor, 1);
    }

    for (const aula of futuras) {
      while (isHoliday(cursor).holiday || isBlockedDate(cursor, bloqueios).blocked) {
        cursor = addDays(cursor, 7);
      }
      const newDateStr = cursor.toISOString().split('T')[0];
      if (newDateStr !== aula.data_prevista) {
        await supabase.from('turma_aulas')
          .update({ data_prevista: newDateStr } as any)
          .eq('id', aula.id);
      }
      cursor = addDays(cursor, 7);
    }

    toast({ title: 'Cronograma reorganizado', description: `${futuras.length} aulas movidas para ${novoDiaSemana}.` });
    await fetchTurmas();
    return { error: null };
  };

  /** Create an extra/avulsa class (turmaId is optional for independent classes) */
  const createAulaAvulsa = async (turmaId: string | null, data: string, observacao: string, professorId?: string, stepOverride?: number) => {
    const insertData: any = {
      turma_id: turmaId || null,
      step_numero: stepOverride || 0,
      data_prevista: data,
      status: 'agendada',
      is_extra: !stepOverride,
      observacao_extra: observacao,
      professor_override_id: professorId || null,
      step_override: stepOverride || null,
    };
    const { error } = await supabase.from('turma_aulas').insert(insertData);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return; }
    toast({ title: 'Aula avulsa criada' });
    fetchTurmas();
  };

  /** Undo a reschedule — delete substitute, restore original */
  const desfazerReagendamento = async (aulaSubstitutaId: string) => {
    const substituta = turmaAulas.find(a => a.id === aulaSubstitutaId);
    if (!substituta) return;
    const originalId = (substituta as any).aula_original_id || substituta.aula_reagendada_id;
    if (!originalId) { toast({ title: 'Erro', description: 'Aula original não encontrada', variant: 'destructive' }); return; }
    // Delete the substitute
    await supabase.from('turma_aulas').delete().eq('id', aulaSubstitutaId);
    // Restore original status
    await supabase.from('turma_aulas').update({ status: 'agendada', aula_reagendada_id: null } as any).eq('id', originalId);
    toast({ title: 'Reagendamento desfeito' });
    fetchTurmas();
  };

  /** Mark a class as realized */
  const realizarAula = async (aulaId: string) => {
    await supabase.from('turma_aulas')
      .update({ status: 'realizada', data_realizada: new Date().toISOString().split('T')[0] } as any)
      .eq('id', aulaId);
    fetchTurmas();
  };

  /** Advance turma to next book (immutable — creates new turma) */
  const advanceTurma = async (turmaId: string, promotedStudentIds: string[], bloqueios: EscolaBloqueio[] = []) => {
    const turma = turmas.find(t => t.id === turmaId);
    if (!turma || !turma.livro_id || !turma.curso_id) return;

    // Get current book
    const { data: currentBook } = await supabase
      .from('ped_livros')
      .select('ordem, total_aulas, nome, curso_id')
      .eq('id', turma.livro_id)
      .single();
    if (!currentBook) return;

    // Find next book in same course
    let nextBook: any = null;
    const { data: nextInCourse } = await supabase
      .from('ped_livros')
      .select('id, nome, curso_id')
      .eq('curso_id', turma.curso_id)
      .eq('ativo', true)
      .gt('ordem', currentBook.ordem)
      .order('ordem', { ascending: true })
      .limit(1)
      .single();

    if (nextInCourse) {
      nextBook = nextInCourse;
    } else {
      // Check cross-course transition
      const crossTarget = CROSS_COURSE_TRANSITIONS[currentBook.nome];
      if (crossTarget) {
        const { data: crossBook } = await supabase
          .from('ped_livros')
          .select('id, nome, curso_id')
          .eq('nome', crossTarget)
          .eq('ativo', true)
          .limit(1)
          .single();
        if (crossBook) nextBook = crossBook;
      }
    }

    // Close current turma
    await updateTurma(turmaId, { status: 'finalizada' } as any);

    // Mark promoted students as 'concluido' in current turma
    for (const studentId of promotedStudentIds) {
      await supabase.from('turma_alunos')
        .update({ status: 'concluido' } as any)
        .eq('turma_id', turmaId)
        .eq('aluno_id', studentId);
    }

    if (!nextBook) {
      toast({ title: 'Turma encerrada', description: 'Todos os módulos foram concluídos.' });
      return null;
    }

    // Create new turma
    const newTurmaData: any = {
      nome: nextBook.nome,
      escola_id: turma.escola_id,
      curso_id: nextBook.curso_id,
      livro_id: nextBook.id,
      professor_id: turma.professor_id,
      dias_semana: turma.dias_semana,
      horario: turma.horario,
      max_alunos: turma.max_alunos,
      turma_anterior_id: turmaId,
      aula_atual: 0,
      data_inicio: new Date().toISOString().split('T')[0],
    };

    const { data: newTurma, error } = await supabase.from('turmas').insert(newTurmaData).select().single();
    if (error || !newTurma) {
      toast({ title: 'Erro ao criar nova turma', variant: 'destructive' });
      return null;
    }

    // Generate calendar for new turma
    const { data: newBookData } = await supabase.from('ped_livros').select('total_aulas').eq('id', nextBook.id).single();
    const totalAulas = newBookData?.total_aulas || 22;
    if (newTurmaData.data_inicio && newTurmaData.dias_semana) {
      await generateAulasCalendar(newTurma.id, new Date(newTurmaData.data_inicio + 'T12:00:00'), newTurmaData.dias_semana, bloqueios, totalAulas, 1, nextBook.id);
    }

    // Migrate promoted students
    for (const studentId of promotedStudentIds) {
      await supabase.from('turma_alunos').insert({
        turma_id: newTurma.id,
        aluno_id: studentId,
        status: 'ativo',
        livro_id: nextBook.id,
      } as any);
    }

    // Auto-generate material receitas for promoted students with mensalidade_material plans
    const newTurmaStartDate = newTurmaData.data_inicio;
    for (const studentId of promotedStudentIds) {
      try {
        // Find active contract for this student in this school
        const { data: contrato } = await supabase
          .from('contratos')
          .select('id, plano_id, valor_material, quantidade_parcelas, escola_id')
          .eq('aluno_id', studentId)
          .eq('escola_id', turma.escola_id)
          .eq('status', 'ativo')
          .limit(1)
          .single();

        if (!contrato || !contrato.valor_material || contrato.valor_material <= 0) continue;

        let planoTipo: string | null = null;
        let valorMaterial = Number(contrato.valor_material);
        let materialParcelas = 1;

        if (contrato.plano_id) {
          const { data: plano } = await supabase
            .from('planos_precos')
            .select('tipo, valor_material, valor_material_parcelas')
            .eq('id', contrato.plano_id)
            .single();

          if (plano) {
            planoTipo = plano.tipo;
            if (plano.valor_material && plano.valor_material > 0) {
              valorMaterial = Number(plano.valor_material);
            }
            if (plano.valor_material_parcelas && plano.valor_material_parcelas > 0) {
              materialParcelas = plano.valor_material_parcelas;
            }
          }
        }

        // Only auto-generate for plans where material is billed separately
        if (planoTipo && planoTipo !== 'mensalidade_material') continue;

        // If no plano, we still generate if contrato has valor_material > 0
        const valorParcela = valorMaterial / materialParcelas;

        // Generate material receitas
        for (let i = 0; i < materialParcelas; i++) {
          const vencDate = new Date(newTurmaStartDate + 'T12:00:00');
          vencDate.setMonth(vencDate.getMonth() + i);
          const vencStr = vencDate.toISOString().split('T')[0];
          const mesRef = vencDate.getMonth() + 1;
          const anoRef = vencDate.getFullYear();

          await supabase.from('receitas').insert({
            escola_id: turma.escola_id,
            aluno_id: studentId,
            tipo: 'material',
            valor: valorParcela,
            data_vencimento: vencStr,
            pago: false,
            mes_referencia: mesRef,
            ano_referencia: anoRef,
            livro_id: nextBook.id,
            parcela_atual: i + 1,
            total_parcelas: materialParcelas,
            observacoes: `Material didático - ${nextBook.nome} (parcela ${i + 1}/${materialParcelas}) - gerado automaticamente`,
          } as any);
        }

        // Create entregas_livro record for tracking
        await supabase.from('entregas_livro').insert({
          escola_id: turma.escola_id,
          aluno_id: studentId,
          livro_id: nextBook.id,
          livro_nome: nextBook.nome,
          valor_pago: valorMaterial,
          entregue: false,
        } as any);
      } catch (err) {
        console.error(`Erro ao gerar receitas de material para aluno ${studentId}:`, err);
      }
    }

    toast({ title: 'Turma avançou!', description: `Nova turma: ${nextBook.nome}` });
    fetchTurmas();
    return newTurma;
  };

  /** Simple advance (legacy — just increment aula_atual) */
  const advanceTurmaStep = async (turmaId: string) => {
    const turma = turmas.find(t => t.id === turmaId);
    if (!turma) return;
    await updateTurma(turmaId, { aula_atual: turma.aula_atual + 1 } as any);
  };

  /** Push next class to next week and reorganize all future classes */
  const reagendarAulaProximaSemana = async (aulaId: string, bloqueios: EscolaBloqueio[] = []) => {
    const aula = turmaAulas.find(a => a.id === aulaId);
    if (!aula) { toast({ title: 'Erro', description: 'Aula não encontrada', variant: 'destructive' }); return; }

    // Get all future scheduled aulas for this turma (including this one), ordered by data_prevista
    const futureAulas = turmaAulas
      .filter(a => a.turma_id === aula.turma_id && a.status === 'agendada' && a.data_prevista >= aula.data_prevista && !(a as any).is_extra)
      .sort((a, b) => a.data_prevista.localeCompare(b.data_prevista));

    if (futureAulas.length === 0) { toast({ title: 'Nenhuma aula agendada para reagendar' }); return; }

    // Mark the first aula (the one being rescheduled) as reagendada
    await supabase.from('turma_aulas')
      .update({ status: 'reagendada' } as any)
      .eq('id', futureAulas[0].id);

    // Shift all future aulas forward by 7 days, skipping holidays/blocks
    for (let i = 0; i < futureAulas.length; i++) {
      const currentAula = futureAulas[i];
      const currentDate = new Date(currentAula.data_prevista + 'T12:00:00');
      let newDate = addDays(currentDate, 7);
      
      // Skip holidays and blocked dates
      while (isHoliday(newDate).holiday || isBlockedDate(newDate, bloqueios).blocked) {
        newDate = addDays(newDate, 7);
      }
      const newDateStr = newDate.toISOString().split('T')[0];

      if (i === 0) {
        // Create a substitute for the rescheduled aula
        await supabase.from('turma_aulas').insert({
          turma_id: currentAula.turma_id,
          semana_numero: currentAula.semana_numero,
          step_numero: currentAula.step_numero,
          data_prevista: newDateStr,
          status: 'agendada',
          aula_reagendada_id: currentAula.id,
          aula_original_id: currentAula.id,
        } as any);
      } else {
        // Just update the date for subsequent aulas
        await supabase.from('turma_aulas')
          .update({ data_prevista: newDateStr } as any)
          .eq('id', currentAula.id);
      }
    }

    toast({ title: 'Aula reagendada', description: 'Todas as aulas futuras foram reorganizadas.' });
    fetchTurmas();
  };

  /** Undo a batch reschedule — delete substitute, restore original, pull all future aulas back 7 days */
  const desfazerReagendamentoEmLote = async (aulaSubstitutaId: string, bloqueios: EscolaBloqueio[] = []) => {
    const substituta = turmaAulas.find(a => a.id === aulaSubstitutaId);
    if (!substituta) return;
    const originalId = (substituta as any).aula_original_id || substituta.aula_reagendada_id;
    if (!originalId) { toast({ title: 'Erro', description: 'Aula original não encontrada', variant: 'destructive' }); return; }

    // Find the original aula to get its data_prevista
    const original = turmaAulas.find(a => a.id === originalId);
    if (!original) { toast({ title: 'Erro', description: 'Aula original não encontrada', variant: 'destructive' }); return; }

    // Delete the substitute
    await supabase.from('turma_aulas').delete().eq('id', aulaSubstitutaId);

    // Restore original status
    await supabase.from('turma_aulas').update({ status: 'agendada', aula_reagendada_id: null } as any).eq('id', originalId);

    // Pull back all future scheduled aulas (after the original's date) by 7 days
    const futureAulas = turmaAulas
      .filter(a => a.turma_id === original.turma_id && a.status === 'agendada' && a.id !== aulaSubstitutaId && a.data_prevista > original.data_prevista && !(a as any).is_extra)
      .sort((a, b) => a.data_prevista.localeCompare(b.data_prevista));

    for (const aula of futureAulas) {
      const currentDate = new Date(aula.data_prevista + 'T12:00:00');
      const newDate = subDays(currentDate, 7);
      const newDateStr = newDate.toISOString().split('T')[0];

      await supabase.from('turma_aulas')
        .update({ data_prevista: newDateStr } as any)
        .eq('id', aula.id);
    }

    toast({ title: 'Reagendamento desfeito', description: 'Cronograma restaurado ao original.' });
    fetchTurmas();
  };

  /**
   * Reparar cronograma de uma turma:
   * - apaga todos os registros em turma_aulas dessa turma
   * - regera o calendário com generateAulasCalendar
   * - marca como 'realizada' as semanas até stepAtual (inclusive)
   * - opcionalmente atualiza data_inicio e aula_atual da turma
   */
  const repararCronograma = async (
    turmaId: string,
    dataInicio: string,
    stepAtual: number,
    diaSemana: string,
    bloqueios: EscolaBloqueio[] = [],
    totalAulas: number = 22,
    livroId?: string
  ) => {
    try {
      // 1. Atualiza data_inicio e aula_atual na turma se necessário
      const turma = turmas.find(t => t.id === turmaId);
      const updates: any = {};
      if (!turma?.data_inicio || turma.data_inicio !== dataInicio) updates.data_inicio = dataInicio;
      if (turma?.dias_semana !== diaSemana) updates.dias_semana = diaSemana;
      if ((turma?.aula_atual ?? -1) !== stepAtual) updates.aula_atual = stepAtual;
      if (Object.keys(updates).length > 0) {
        await supabase.from('turmas').update(updates).eq('id', turmaId);
      }

      // 2. Apaga turma_aulas existentes (mantém presencas intactas)
      const { error: delError } = await supabase.from('turma_aulas').delete().eq('turma_id', turmaId);
      if (delError) {
        toast({ title: 'Erro ao limpar cronograma antigo', description: delError.message, variant: 'destructive' });
        return { error: delError };
      }

      // 3. Regera calendário
      const startDate = new Date(dataInicio + 'T12:00:00');
      const { error: genError } = await generateAulasCalendar(turmaId, startDate, diaSemana, bloqueios, totalAulas, 1, livroId);
      if (genError) {
        toast({ title: 'Erro ao gerar cronograma', description: (genError as any).message, variant: 'destructive' });
        return { error: genError };
      }

      // 4. Marca semanas 1..stepAtual como realizadas
      if (stepAtual > 0) {
        const { error: upError } = await supabase
          .from('turma_aulas')
          .update({ status: 'realizada' } as any)
          .eq('turma_id', turmaId)
          .lte('semana_numero', stepAtual);
        if (upError) {
          toast({ title: 'Erro ao marcar aulas realizadas', description: upError.message, variant: 'destructive' });
          return { error: upError };
        }
      }

      toast({ title: 'Cronograma reparado', description: `${totalAulas} aulas geradas, ${stepAtual} marcadas como realizadas.` });
      await fetchTurmas();
      return { error: null };
    } catch (err: any) {
      toast({ title: 'Erro inesperado', description: err.message, variant: 'destructive' });
      return { error: err };
    }
  };

  /** Edit a single class date without reorganizing the schedule */
  const editarDataAula = async (aulaId: string, novaData: Date) => {
    const newDateStr = novaData.toISOString().split('T')[0];
    const { error } = await supabase.from('turma_aulas')
      .update({ data_prevista: newDateStr } as any)
      .eq('id', aulaId);
    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Data alterada', description: `Aula movida para ${format(novaData, 'dd/MM/yyyy')}.` });
      fetchTurmas();
    }
  };

  /** Excluir uma aula específica do cronograma com renumeração compactando os steps posteriores.
   *  Bloqueia se houver presenças lançadas para essa data nessa turma. */
  const excluirAulaDoCronograma = async (aulaId: string, modo: 'compactar' | 'manter' = 'compactar') => {
    const aula = turmaAulas.find(a => a.id === aulaId);
    if (!aula) { toast({ title: 'Erro', description: 'Aula não encontrada', variant: 'destructive' }); return { error: 'not_found' }; }

    // Validar presenças lançadas
    const { count: presCount, error: presErr } = await supabase
      .from('presencas')
      .select('id', { count: 'exact', head: true })
      .eq('turma_id', aula.turma_id)
      .eq('data_aula', aula.data_prevista);
    if (presErr) { toast({ title: 'Erro', description: presErr.message, variant: 'destructive' }); return { error: presErr }; }
    if ((presCount ?? 0) > 0) {
      toast({ title: 'Não é possível excluir', description: 'Apague as presenças desta aula antes de remover.', variant: 'destructive' });
      return { error: 'has_presencas' };
    }

    // Deletar a aula
    const { error: delErr } = await supabase.from('turma_aulas').delete().eq('id', aulaId);
    if (delErr) { toast({ title: 'Erro', description: delErr.message, variant: 'destructive' }); return { error: delErr }; }

    // Compactar: decrementar semana_numero e step_numero (se >0) das aulas regulares posteriores
    if (modo === 'compactar' && !(aula as any).is_extra) {
      const posteriores = turmaAulas
        .filter(a => a.turma_id === aula.turma_id && a.id !== aulaId && !(a as any).is_extra && a.semana_numero > aula.semana_numero);
      for (const a of posteriores) {
        const updates: any = { semana_numero: a.semana_numero - 1 };
        if (a.step_numero && a.step_numero > 0) updates.step_numero = a.step_numero - 1;
        await supabase.from('turma_aulas').update(updates).eq('id', a.id);
      }

      // Ajustar aula_atual da turma se necessário
      const turma = turmas.find(t => t.id === aula.turma_id);
      if (turma && turma.aula_atual > 0 && aula.semana_numero <= turma.aula_atual) {
        await supabase.from('turmas').update({ aula_atual: turma.aula_atual - 1 } as any).eq('id', turma.id);
      }
    }

    toast({ title: 'Aula excluída', description: modo === 'compactar' ? 'Aulas posteriores foram renumeradas.' : 'Posição mantida.' });
    await fetchTurmas();
    return { error: null };
  };

  /** Adicionar aula extra ao cronograma em data específica, opcionalmente vinculada a um step. */
  const adicionarAulaCronograma = async (turmaId: string, data: string, step?: number | null, observacao?: string) => {
    const insertData: any = {
      turma_id: turmaId,
      semana_numero: step ?? 0,
      step_numero: step ?? 0,
      data_prevista: data,
      status: 'agendada',
      is_extra: true,
      observacao_extra: observacao || null,
      step_override: step ?? null,
    };
    const { error } = await supabase.from('turma_aulas').insert(insertData);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    toast({ title: 'Aula extra adicionada' });
    await fetchTurmas();
    return { error: null };
  };

  /** Update step_entrada for a single turma_alunos row */
  const updateTurmaAlunoStepEntrada = async (turmaAlunoId: string, stepEntrada: number | null) => {
    const { error } = await supabase
      .from('turma_alunos')
      .update({ step_entrada: stepEntrada } as any)
      .eq('id', turmaAlunoId);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    await fetchTurmas();
    return { error: null };
  };

  /** Set step_entrada for all active students of a turma that currently have it null */
  const setStepEntradaTurmaAll = async (turmaId: string, stepEntrada: number) => {
    const { error } = await supabase
      .from('turma_alunos')
      .update({ step_entrada: stepEntrada } as any)
      .eq('turma_id', turmaId)
      .eq('status', 'ativo')
      .is('step_entrada', null);
    if (error) { toast({ title: 'Erro', description: error.message, variant: 'destructive' }); return { error }; }
    toast({ title: 'Step de entrada definido', description: `Aplicado a todos os alunos sem step.` });
    await fetchTurmas();
    return { error: null };
  };

  return { 
    turmas, turmaAlunos, turmaAulas, professores, loading, 
    fetchTurmas, createTurma, updateTurma, deleteTurma, 
    addAlunoToTurma, removeAlunoFromTurma, transferAluno,
    advanceTurma, advanceTurmaStep,
    cancelarAula, reagendarAula, realizarAula, createAulaAvulsa,
    generateAulasCalendar, desfazerReagendamento, desfazerReagendamentoEmLote, reagendarAulaProximaSemana,
    editarDataAula, repararCronograma, reorganizarCronogramaDia,
    excluirAulaDoCronograma, adicionarAulaCronograma,
    updateTurmaAlunoStepEntrada, setStepEntradaTurmaAll,
  };
};
