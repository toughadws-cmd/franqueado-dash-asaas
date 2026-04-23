import { useState, useMemo, useEffect, useCallback } from 'react';
import { format, startOfWeek, addDays, addWeeks, subWeeks, isSameDay, isToday, isBefore, startOfToday } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useTurmas, generateClassDates, type TurmaAula } from '@/hooks/useTurmas';
import { RepararCronogramaDialog } from '@/components/pedagogico/RepararCronogramaDialog';
import { AjustarEntradaAlunoDialog } from '@/components/pedagogico/AjustarEntradaAlunoDialog';
import { formatTurmaLabel } from '@/lib/turmaLabelHelper';
import { useAlunos } from '@/hooks/useAlunos';
import { useEscolas } from '@/hooks/useEscolas';
import { usePedCursos } from '@/hooks/usePedCursos';
import { usePresencas } from '@/hooks/usePresencas';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { 
  Plus, Trash2, Users, CheckCircle, Calendar, CalendarIcon, MessageSquare, Star, 
  ClipboardCheck, ChevronLeft, ChevronRight, CalendarOff, ArrowRightLeft, 
  XCircle, Clock, Play, Square, UserPlus, Printer, FastForward, Search, Undo2, History, RotateCcw, Pencil, AlertTriangle
} from 'lucide-react';
import { isHoliday, getNextNonHolidayWeekday, isBlockedDate, type EscolaBloqueio } from '@/lib/brazilianHolidays';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
const HORARIOS = Array.from({ length: 27 }, (_, i) => {
  const h = Math.floor(i / 2) + 7;
  const m = i % 2 === 0 ? '00' : '30';
  return `${String(h).padStart(2, '0')}:${m}`;
}).filter(h => parseInt(h.split(':')[0]) <= 20);

function formatHorario(start: string): string {
  const [h, m] = start.split(':').map(Number);
  return `${start} às ${String(h + 2).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function parseStartHour(horario: string | null): number | null {
  if (!horario) return null;
  const match = horario.match(/^(\d{2}):(\d{2})/);
  if (!match) return null;
  return parseInt(match[1]) * 60 + parseInt(match[2]);
}

function getStepForWeek(
  turma: { data_inicio: string | null; aula_atual: number; dias_semana: string | null; livro_id: string | null },
  columnDate: Date,
  livros: { id: string; total_aulas: number }[],
  bloqueios: EscolaBloqueio[] = []
): number {
  if (!turma.data_inicio || !turma.dias_semana) return turma.aula_atual;
  const [year, month, day] = turma.data_inicio.split('-').map(Number);
  const startDate = new Date(year, month - 1, day);
  const target = new Date(columnDate.getFullYear(), columnDate.getMonth(), columnDate.getDate());
  if (target < startDate) return turma.aula_atual;
  let count = 0;
  const current = new Date(startDate);
  while (current <= target) {
    if (!isHoliday(current).holiday && !isBlockedDate(current, bloqueios).blocked) {
      if (current.getTime() === target.getTime()) break;
      count++;
    }
    current.setDate(current.getDate() + 7);
  }
  const projectedStep = 1 + count;
  const livro = livros.find(l => l.id === turma.livro_id);
  const maxStep = livro?.total_aulas || 999;
  return Math.min(projectedStep, maxStep);
}

// Status colors for attendance cells
const STATUS_COLORS: Record<string, string> = {
  presente: 'bg-green-500',
  falta: 'bg-red-500',
  falta_justificada: 'bg-yellow-500',
  reposicao: 'bg-blue-500',
};

const AULA_STATUS_COLORS: Record<string, string> = {
  agendada: 'bg-blue-500',
  realizada: 'bg-green-500',
  cancelada: 'bg-muted-foreground/30',
  reagendada: 'bg-orange-500',
};

interface AulaFeedback {
  id: string;
  turma_id: string;
  aluno_id: string;
  aula_numero: number;
  nota: number | null;
  feedback: string | null;
  created_by: string | null;
  created_at: string | null;
}

export default function Turmas() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [escolaFilter, setEscolaFilter] = useState('all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { 
    turmas: allTurmas, turmaAlunos, turmaAulas, professores, 
    createTurma, updateTurma, deleteTurma, addAlunoToTurma, removeAlunoFromTurma, 
    advanceTurma, advanceTurmaStep, transferAluno, cancelarAula, reagendarAula, realizarAula,
    createAulaAvulsa, fetchTurmas, desfazerReagendamento, desfazerReagendamentoEmLote, reagendarAulaProximaSemana,
    editarDataAula, repararCronograma, reorganizarCronogramaDia, setStepEntradaTurmaAll,
    excluirAulaDoCronograma, adicionarAulaCronograma,
  } = useTurmas();
  const turmas = useMemo(() => filterByEscola(allTurmas), [allTurmas, filterByEscola]);
  const { alunos } = useAlunos();
  const { escolas } = useEscolas();
  const { cursos, livros, unidades } = usePedCursos();
  const { bulkRegisterPresenca, fetchPresencas, presencas } = usePresencas();
  const queryClient = useQueryClient();
  const { escolaIds, user, isAdmin, isFranqueado, isCoordenadorPedagogico } = useAuth();
  const podeReparar = isAdmin || isFranqueado || isCoordenadorPedagogico;

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [cursoFilter, setCursoFilter] = useState('all');
  const [diaFilter, setDiaFilter] = useState('all');
  const [professorFilter, setProfessorFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPendente, setFilterPendente] = useState(false);

  // Fetch school blocks
  const { data: bloqueios = [], refetch: refetchBloqueios } = useQuery({
    queryKey: ['escola-bloqueios', escolaIds],
    queryFn: async () => {
      let query = supabase.from('escola_bloqueios').select('*');
      if (escolaIds.length > 0) query = query.in('escola_id', escolaIds);
      const { data } = await query.order('data_inicio', { ascending: true });
      return (data || []) as EscolaBloqueio[];
    },
  });

  // Fetch profiles for resolving encerrada_por names
  const { data: profiles = [] } = useQuery({
    queryKey: ['profiles-all'],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('user_id, nome');
      return data || [];
    },
  });

  const getProfileName = (userId: string | null) => {
    if (!userId) return '—';
    const p = profiles.find((pr: any) => pr.user_id === userId);
    return p ? (p as any).nome : 'Desconhecido';
  };

  const turmasEncerradas = useMemo(() => turmas.filter(t => t.status === 'finalizada'), [turmas]);

  const handleEncerrarTurma = async (turmaId: string) => {
    await updateTurma(turmaId, { status: 'finalizada', encerrada_por: user?.id || null, encerrada_em: new Date().toISOString() } as any);
    setShowEncerrarConfirm(null);
  };

  const handleReabrirTurma = async (turmaId: string) => {
    await updateTurma(turmaId, { status: 'aberta', encerrada_por: null, encerrada_em: null } as any);
  };

  // Bloqueios dialog
  const [showBloqueios, setShowBloqueios] = useState(false);
  const [bloqueioForm, setBloqueioForm] = useState({ nome: '', tipo: 'feriado_municipal', data_inicio: undefined as Date | undefined, data_fim: undefined as Date | undefined });

  const handleAddBloqueio = async () => {
    if (!bloqueioForm.nome || !bloqueioForm.data_inicio || !bloqueioForm.data_fim || escolaIds.length === 0) return;
    const { error } = await supabase.from('escola_bloqueios').insert({
      escola_id: escolaIds[0],
      nome: bloqueioForm.nome,
      tipo: bloqueioForm.tipo,
      data_inicio: format(bloqueioForm.data_inicio, 'yyyy-MM-dd'),
      data_fim: format(bloqueioForm.data_fim, 'yyyy-MM-dd'),
      created_by: user?.id || null,
    } as any);
    if (!error) {
      toast({ title: 'Bloqueio adicionado!' });
      setBloqueioForm({ nome: '', tipo: 'feriado_municipal', data_inicio: undefined, data_fim: undefined });
      refetchBloqueios();
    }
  };

  const handleDeleteBloqueio = async (id: string) => {
    await supabase.from('escola_bloqueios').delete().eq('id', id);
    refetchBloqueios();
    toast({ title: 'Bloqueio removido!' });
  };

  // Exam steps
  const { data: provaSteps = [] } = useQuery({
    queryKey: ['ped-livro-provas'],
    queryFn: async () => {
      const { data } = await supabase.from('ped_livro_provas').select('*');
      return data || [];
    },
  });

  const isProvaStep = useCallback((livroId: string | null, stepNum: number) => {
    if (!livroId) return false;
    return provaSteps.some((p: any) => p.livro_id === livroId && p.step_numero === stepNum);
  }, [provaSteps]);

  // Dialog states
  const [showCreate, setShowCreate] = useState(false);
  const [showCreateExisting, setShowCreateExisting] = useState(false);
  const [showDetail, setShowDetail] = useState<string | null>(null);
  const [showChamada, setShowChamada] = useState<string | null>(null);
  const [showTransfer, setShowTransfer] = useState<{ turmaId: string; alunoId: string } | null>(null);
  const [showAjustarEntrada, setShowAjustarEntrada] = useState<{ turmaId: string; turmaAlunoId: string; alunoId: string; alunoNome: string; stepEntrada: number | null } | null>(null);
  const [showSetStepAll, setShowSetStepAll] = useState<string | null>(null);
  const [bulkStepValue, setBulkStepValue] = useState<number>(1);
  const [showCancelAula, setShowCancelAula] = useState<TurmaAula | null>(null);
  const [showReagendarAula, setShowReagendarAula] = useState<TurmaAula | null>(null);
  const [showAdvance, setShowAdvance] = useState<string | null>(null);
  const [showAddAluno, setShowAddAluno] = useState<string | null>(null);
  const [addAlunoSearch, setAddAlunoSearch] = useState('');
  const [showUndoChamada, setShowUndoChamada] = useState(false);
  const [undoLoading, setUndoLoading] = useState(false);
  const [showEncerrarConfirm, setShowEncerrarConfirm] = useState<string | null>(null);
  const [showEncerradasHistory, setShowEncerradasHistory] = useState(false);
  const [reagendarMode, setReagendarMode] = useState<'choice' | 'manual' | null>(null);
  const [reagendarChoiceAula, setReagendarChoiceAula] = useState<TurmaAula | null>(null);
  const [pushLoading, setPushLoading] = useState(false);
  const [showUndoReagendarConfirm, setShowUndoReagendarConfirm] = useState<TurmaAula | null>(null);
  const [showRepararCronograma, setShowRepararCronograma] = useState<string | null>(null);
  const [showInconsistentesList, setShowInconsistentesList] = useState(false);

  // Forms
  const [form, setForm] = useState({ nome: '', curso_id: '', livro_id: '', professor_id: '', dia_semana: '', horario_inicio: '', data_inicio: undefined as Date | undefined });
  const [existingForm, setExistingForm] = useState({ nome: '', curso_id: '', livro_id: '', professor_id: '', dia_semana: '', horario_inicio: '', data_inicio: undefined as Date | undefined, aula_atual: 1 });
  const [chamadaMap, setChamadaMap] = useState<Record<string, { tipo: string; observacao: string }>>({});
  const [chamadaFeedback, setChamadaFeedback] = useState('');
  const [chamadaFeedbackNota, setChamadaFeedbackNota] = useState<number | ''>('');
  const [chamadaFeedbackData, setChamadaFeedbackData] = useState<Date | undefined>(undefined);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferMotivo, setTransferMotivo] = useState('');
  const [cancelMotivo, setCancelMotivo] = useState('');
  const [reagendarDate, setReagendarDate] = useState<Date | undefined>();
  const [reagendarHorario, setReagendarHorario] = useState('');
  const [reagendarProfessor, setReagendarProfessor] = useState('');
  const [reagendarReorganizarFuturas, setReagendarReorganizarFuturas] = useState(false);
  const [pendingDiaSemana, setPendingDiaSemana] = useState<{ turmaId: string; dia: string } | null>(null);
  const [advanceStudents, setAdvanceStudents] = useState<Record<string, boolean>>({});
  const [showAulaAvulsa, setShowAulaAvulsa] = useState(false);
  const [aulaAvulsaForm, setAulaAvulsaForm] = useState({ turma_id: '', data: '', horario: '', tipo: 'reforco', observacao: '', professor_id: '', step_numero: '' });

  // Detail state
  const [detailTab, setDetailTab] = useState('diary');
  const [feedbackData, setFeedbackData] = useState<AulaFeedback[]>([]);

  const filteredLivros = form.curso_id ? livros.filter(l => l.curso_id === form.curso_id) : livros;
  const existingFilteredLivros = existingForm.curso_id ? livros.filter(l => l.curso_id === existingForm.curso_id) : livros;
  const selectedExistingLivro = livros.find(l => l.id === existingForm.livro_id);

  // Filtered turma list
  const filteredTurmas = useMemo(() => {
    return turmas.filter(t => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (cursoFilter !== 'all' && t.curso_id !== cursoFilter) return false;
      if (diaFilter !== 'all' && t.dias_semana !== diaFilter) return false;
      if (professorFilter !== 'all' && t.professor_id !== professorFilter) return false;
      if (searchQuery && !t.nome.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [turmas, statusFilter, cursoFilter, diaFilter, professorFilter, searchQuery]);

  const handleLivroChange = (livroId: string) => {
    const livro = livros.find(l => l.id === livroId);
    setForm(prev => ({ ...prev, livro_id: livroId, nome: livro?.nome || prev.nome }));
  };

  const handleExistingLivroChange = (livroId: string) => {
    const livro = livros.find(l => l.id === livroId);
    setExistingForm(prev => ({ ...prev, livro_id: livroId, nome: livro?.nome || prev.nome, aula_atual: 1 }));
  };

  const handleCreate = async () => {
    if (!form.nome || escolaIds.length === 0 || !form.dia_semana) return;
    const horarioFull = form.horario_inicio ? formatHorario(form.horario_inicio) : null;
    const livro = livros.find(l => l.id === form.livro_id);
    await createTurma({
      nome: form.nome,
      escola_id: escolaIds[0],
      curso_id: form.curso_id || null,
      livro_id: form.livro_id || null,
      professor_id: form.professor_id || null,
      horario: horarioFull,
      dias_semana: form.dia_semana || null,
      data_inicio: form.data_inicio ? format(form.data_inicio, 'yyyy-MM-dd') : null,
    } as any, bloqueios, livro?.total_aulas || 22);
    setShowCreate(false);
    setForm({ nome: '', curso_id: '', livro_id: '', professor_id: '', dia_semana: '', horario_inicio: '', data_inicio: undefined });
  };

  const handleCreateExisting = async () => {
    if (!existingForm.nome || escolaIds.length === 0 || !existingForm.dia_semana) return;
    const horarioFull = existingForm.horario_inicio ? formatHorario(existingForm.horario_inicio) : null;
    const livro = livros.find(l => l.id === existingForm.livro_id);
    const startStep = existingForm.aula_atual;
    await createTurma({
      nome: existingForm.nome,
      escola_id: escolaIds[0],
      curso_id: existingForm.curso_id || null,
      livro_id: existingForm.livro_id || null,
      professor_id: existingForm.professor_id || null,
      horario: horarioFull,
      dias_semana: existingForm.dia_semana || null,
      data_inicio: existingForm.data_inicio ? format(existingForm.data_inicio, 'yyyy-MM-dd') : null,
      aula_atual: existingForm.aula_atual - 1,
    } as any, bloqueios, livro?.total_aulas || 22, startStep);
    setShowCreateExisting(false);
    setExistingForm({ nome: '', curso_id: '', livro_id: '', professor_id: '', dia_semana: '', horario_inicio: '', data_inicio: undefined, aula_atual: 1 });
  };

  const turmaAlunosList = (turmaId: string) => {
    const ids = turmaAlunos.filter(ta => ta.turma_id === turmaId && ta.status === 'ativo').map(ta => ta.aluno_id);
    return alunos.filter(a => ids.includes(a.id));
  };

  const allTurmaAlunosList = (turmaId: string) => {
    return turmaAlunos.filter(ta => ta.turma_id === turmaId);
  };

  // Open chamada (attendance) dialog
  const openChamada = (turmaId: string) => {
    const turma = turmas.find(t => t.id === turmaId);
    if (!turma) return;
    const currentSemana = turma.aula_atual + 1;
    // Procura aula desta semana — prioriza substituta sobre original reagendada/cancelada
    const aulasSemana = turmaAulas.filter(a => a.turma_id === turmaId && a.semana_numero === currentSemana);
    const aulaAtiva = aulasSemana.find(a => a.status === 'agendada')
      || aulasSemana.find(a => a.status !== 'cancelada' && a.status !== 'reagendada');
    if (!aulaAtiva && aulasSemana.some(a => a.status === 'cancelada')) {
      toast({
        title: 'Aula cancelada',
        description: 'Esta aula foi cancelada. Avance o step ou reagende antes de registrar chamada.',
        variant: 'destructive',
      });
      return;
    }
    const alunosDaTurma = turmaAlunosList(turmaId);
    const map: Record<string, { tipo: string; observacao: string }> = {};
    alunosDaTurma.forEach(a => { map[a.id] = { tipo: 'presente', observacao: '' }; });
    setChamadaMap(map);
    setChamadaFeedback('');
    setChamadaFeedbackNota('');
    setChamadaFeedbackData(undefined);
    setShowChamada(turmaId);
  };

  const saveChamada = async () => {
    if (!showChamada || !user) return;
    const turma = turmas.find(t => t.id === showChamada);
    if (!turma) return;

    const currentSemana = turma.aula_atual + 1;

    // Check for uncorrected exams but don't block attendance
    const { data: pendingExams } = await supabase
      .from('provas_pendentes')
      .select('id')
      .eq('turma_id', showChamada)
      .eq('corrigido', false);
    if (pendingExams && pendingExams.length > 0) {
      toast({ title: 'Aviso: provas pendentes', description: 'Existem provas aguardando correção nesta turma.' });
    }

    // Procura a aula desta semana ignorando canceladas/reagendadas
    const aulasSemana = turmaAulas.filter(a => a.turma_id === showChamada && a.semana_numero === currentSemana);
    const aulaRecord = aulasSemana.find(a => a.status === 'agendada')
      || aulasSemana.find(a => a.status !== 'cancelada' && a.status !== 'reagendada');
    const dataAula = aulaRecord ? aulaRecord.data_prevista : new Date().toISOString().split('T')[0];
    const currentStep = aulaRecord?.step_numero || 0;

    const records = Object.entries(chamadaMap).map(([alunoId, { tipo, observacao }]) => ({
      turma_id: showChamada,
      aluno_id: alunoId,
      data_aula: dataAula,
      presente: tipo === 'presente' || tipo === 'reposicao',
      tipo,
      observacao: observacao || null,
      registrado_por: user.id,
    }));
    await bulkRegisterPresenca(records);

    // Save feedback to turma_aula_feedback if provided
    if (chamadaFeedback.trim()) {
      const presenteAlunos = Object.entries(chamadaMap)
        .filter(([, v]) => v.tipo === 'presente' || v.tipo === 'reposicao')
        .map(([id]) => id);
      if (presenteAlunos.length > 0) {
        // Determinar aula_numero: se data retroativa selecionada, derivar da turma_aulas correspondente
        let feedbackAulaNumero: number = currentStep > 0 ? currentStep : currentSemana;
        if (chamadaFeedbackData) {
          const dataSel = format(chamadaFeedbackData, 'yyyy-MM-dd');
          const aulaSel = turmaAulas.find(
            a => a.turma_id === showChamada
              && (a.data_realizada === dataSel || a.data_prevista === dataSel)
              && a.status !== 'cancelada' && a.status !== 'reagendada'
          );
          if (!aulaSel) {
            toast({ title: 'Data inválida', description: 'A data selecionada não corresponde a nenhuma aula desta turma.', variant: 'destructive' });
            return;
          }
          feedbackAulaNumero = aulaSel.step_numero || aulaSel.semana_numero;
        }
        const feedbackRows = presenteAlunos.map(alunoId => ({
          turma_id: showChamada,
          aluno_id: alunoId,
          aula_numero: feedbackAulaNumero,
          feedback: chamadaFeedback.trim(),
          nota: chamadaFeedbackNota !== '' ? chamadaFeedbackNota : null,
          created_by: user.id,
        }));
        await supabase.from('turma_aula_feedback').insert(feedbackRows as any);
      }
    }

    await advanceTurmaStep(showChamada);

    // Mark current turma_aula as realizada
    const aula = turmaAulas.find(a => a.turma_id === showChamada && a.semana_numero === currentSemana && a.status === 'agendada');
    if (aula) await realizarAula(aula.id);

    // Create provas_pendentes if exam step (only for real steps)
    if (turma.livro_id && currentStep > 0 && isProvaStep(turma.livro_id, currentStep)) {
      const presenteAlunos = Object.entries(chamadaMap).filter(([, v]) => v.tipo === 'presente' || v.tipo === 'reposicao').map(([id]) => id);
      if (presenteAlunos.length > 0) {
        const rows = presenteAlunos.map(alunoId => ({
          turma_id: showChamada,
          aluno_id: alunoId,
          livro_id: turma.livro_id!,
          step_numero: currentStep,
        }));
        await supabase.from('provas_pendentes').upsert(rows as any, { onConflict: 'turma_id,aluno_id,step_numero' });
        queryClient.invalidateQueries({ queryKey: ['provas-pendentes'] });
      }
    }

    // Auto-create reposicoes for absent students
    const faltaAlunos = Object.entries(chamadaMap).filter(([, v]) => v.tipo === 'falta');
    if (faltaAlunos.length > 0 && turma.escola_id) {
      const stepLabel = currentStep > 0 ? `Step ${currentStep}` : `Semana ${currentSemana} (Extra)`;
      const reposicaoRows = faltaAlunos.map(([alunoId]) => ({
        aluno_id: alunoId,
        turma_original_id: showChamada,
        escola_id: turma.escola_id,
        motivo: `Falta na aula (${stepLabel})`,
        status: 'pendente',
        data_falta: dataAula,
        step_faltou: currentStep > 0 ? currentStep : currentSemana,
      }));
      await supabase.from('reposicoes').insert(reposicaoRows as any);
      queryClient.invalidateQueries({ queryKey: ['reposicoes'] });
    }

    setShowChamada(null);
  };

  // Undo last chamada
  const undoChamada = async () => {
    if (!showDetail || !detailTurma || detailTurma.aula_atual <= 0) return;
    setUndoLoading(true);
    try {
      const semanaToRevert = detailTurma.aula_atual;
      
      // Find the aula record for this semana
      const aulaRecord = turmaAulas.find(a => a.turma_id === detailTurma.id && a.semana_numero === semanaToRevert);
      const dataAula = aulaRecord?.data_prevista;
      const stepToRevert = aulaRecord?.step_numero || 0;

      // 1. Delete presences for this step
      if (dataAula) {
        await supabase.from('presencas').delete()
          .eq('turma_id', detailTurma.id)
          .eq('data_aula', dataAula);
      }

      // 2. If exam step, delete uncorrected provas
      let provaWarning = false;
      if (detailTurma.livro_id && stepToRevert > 0 && isProvaStep(detailTurma.livro_id, stepToRevert)) {
        const { data: provas } = await supabase.from('provas_pendentes')
          .select('id, corrigido')
          .eq('turma_id', detailTurma.id)
          .eq('step_numero', stepToRevert);
        
        const corrected = provas?.filter(p => p.corrigido) || [];
        const uncorrected = provas?.filter(p => !p.corrigido) || [];
        
        if (corrected.length > 0) provaWarning = true;
        if (uncorrected.length > 0) {
          await supabase.from('provas_pendentes').delete()
            .eq('turma_id', detailTurma.id)
            .eq('step_numero', stepToRevert)
            .eq('corrigido', false);
        }
        queryClient.invalidateQueries({ queryKey: ['provas-pendentes'] });
        queryClient.invalidateQueries({ queryKey: ['provas-historico'] });
      }

      // 3. Revert turma_aula status to agendada
      if (aulaRecord) {
        await supabase.from('turma_aulas').update({ 
          status: 'agendada', 
          data_realizada: null 
        } as any).eq('id', aulaRecord.id);
      }

      // 4. Decrement aula_atual (semana-based)
      await supabase.from('turmas').update({ 
        aula_atual: semanaToRevert - 1 
      } as any).eq('id', detailTurma.id);

      await fetchTurmas();
      await fetchPresencas(detailTurma.id);

      const label = stepToRevert > 0 ? `Step ${stepToRevert}` : `Semana ${semanaToRevert}`;
      toast({ 
        title: 'Chamada desfeita!', 
        description: provaWarning 
          ? `${label} revertido. Provas já corrigidas foram mantidas.`
          : `${label} revertido com sucesso.`
      });
    } catch (err) {
      toast({ title: 'Erro ao desfazer chamada', variant: 'destructive' });
    } finally {
      setUndoLoading(false);
      setShowUndoChamada(false);
    }
  };

  // Open advance dialog
  const openAdvance = (turmaId: string) => {
    const alunosDaTurma = turmaAlunosList(turmaId);
    const map: Record<string, boolean> = {};
    alunosDaTurma.forEach(a => { map[a.id] = true; });
    setAdvanceStudents(map);
    setShowAdvance(turmaId);
  };

  const handleAdvance = async () => {
    if (!showAdvance) return;
    const promoted = Object.entries(advanceStudents).filter(([, v]) => v).map(([id]) => id);
    await advanceTurma(showAdvance, promoted, bloqueios);
    setShowAdvance(null);
  };

  // Detail dialog
  const detailTurma = turmas.find(t => t.id === showDetail);
  const detailCurso = detailTurma ? cursos.find(c => c.id === detailTurma.curso_id) : null;
  const detailLivro = detailTurma ? livros.find(l => l.id === detailTurma.livro_id) : null;
  const detailProfessor = detailTurma ? professores.find(p => p.user_id === detailTurma.professor_id) : null;
  const detailAulas = useMemo(() => turmaAulas.filter(a => a.turma_id === showDetail).sort((a, b) => a.semana_numero - b.semana_numero), [turmaAulas, showDetail]);

  useEffect(() => {
    if (showDetail) {
      setDetailTab('diary');
      fetchPresencas(showDetail);
      fetchFeedbackForTurma(showDetail);
    }
  }, [showDetail]);

  const fetchFeedbackForTurma = async (turmaId: string) => {
    const { data } = await supabase.from('turma_aula_feedback').select('*').eq('turma_id', turmaId);
    setFeedbackData((data || []) as AulaFeedback[]);
  };

  // Helper: count regular steps (excluding extras) for a livro
  const getRegularSteps = useCallback((livroId: string | null) => {
    if (!livroId) return 0;
    const livro = livros.find(l => l.id === livroId);
    if (!livro) return 0;
    const extrasCount = unidades.filter(u => u.livro_id === livroId && u.tipo === 'extra').length;
    return livro.total_aulas - extrasCount;
  }, [livros, unidades]);

  // Helper: get current completed step from turma_aulas (new model)
  const getCurrentStepFromAulas = useCallback((turmaId: string) => {
    const aulas = turmaAulas.filter(a => a.turma_id === turmaId && a.step_numero > 0 && a.status === 'realizada');
    if (aulas.length === 0) return 0;
    return Math.max(...aulas.map(a => a.step_numero));
  }, [turmaAulas]);

  const totalSemanas = detailLivro?.total_aulas || 0;
  const regularSteps = getRegularSteps(detailTurma?.livro_id || null);

  // Detecta cronograma incompleto/inconsistente para a turma em detalhe
  const cronogramaIncompleto = useMemo(() => {
    if (!detailTurma) return false;
    if (totalSemanas === 0) return false;
    if (!detailTurma.data_inicio) return true;
    const aulasCount = detailAulas.filter(a => !(a as any).is_extra).length;
    if (aulasCount < totalSemanas * 0.5) return true; // menos da metade dos registros esperados
    const todasCanceladas = aulasCount > 0 && detailAulas.filter(a => !(a as any).is_extra).every(a => a.status === 'cancelada');
    if (todasCanceladas) return true;
    return false;
  }, [detailTurma, detailAulas, totalSemanas]);

  // Conta turmas com cronograma incompleto (banner global para Admin)
  const turmasInconsistentes = useMemo(() => {
    if (!podeReparar) return [] as { turma: typeof turmas[number]; motivo: string }[];
    const out: { turma: typeof turmas[number]; motivo: string }[] = [];
    for (const t of turmas) {
      if (t.status !== 'aberta') continue;
      if (!t.data_inicio) { out.push({ turma: t, motivo: 'Sem data de início' }); continue; }
      const livro = livros.find(l => l.id === t.livro_id);
      const total = livro?.total_aulas || 0;
      if (total === 0) continue;
      const aulas = turmaAulas.filter(a => a.turma_id === t.id && !(a as any).is_extra);
      if (aulas.length < total * 0.5) {
        out.push({ turma: t, motivo: `Apenas ${aulas.length} de ${total} aulas geradas` });
        continue;
      }
      const todasCanceladas = aulas.length > 0 && aulas.every(a => a.status === 'cancelada');
      if (todasCanceladas) out.push({ turma: t, motivo: 'Todas as aulas canceladas' });
    }
    return out;
  }, [turmas, livros, turmaAulas, podeReparar]);

  // Weekly calendar
  const weekDays = useMemo(() => {
    return DIAS.map((dia, i) => {
      const date = addDays(weekStart, i);
      const holidayCheck = isHoliday(date);
      const blockCheck = isBlockedDate(date, bloqueios);
      return { dia, date, isHoliday: holidayCheck.holiday || blockCheck.blocked, holidayName: holidayCheck.name || blockCheck.name };
    });
  }, [weekStart, bloqueios]);

  const calendarSlots = useMemo(() => {
    const slots: Record<string, { turmas: typeof turmas; rescheduled: typeof turmas }> = {};
    DIAS.forEach(d => { slots[d] = { turmas: [], rescheduled: [] }; });
    const openTurmas = turmas.filter(t => t.status === 'aberta' && t.dias_semana);

    weekDays.forEach(({ dia, date, isHoliday: isH }) => {
      const turmasForDay = openTurmas.filter(t => {
        if (t.dias_semana !== dia) return false;
        if (t.data_inicio) {
          const [y, m, d] = t.data_inicio.split('-').map(Number);
          if (new Date(date.getFullYear(), date.getMonth(), date.getDate()) < new Date(y, m - 1, d)) return false;
          const livro = livros.find(l => l.id === t.livro_id);
          if (livro) {
            const step = getStepForWeek(t, date, livros, bloqueios);
            if (step > livro.total_aulas) return false;
          }
        }
        return true;
      });
      if (!isH) slots[dia].turmas = turmasForDay;
    });

    for (let weeksBack = 1; weeksBack <= 4; weeksBack++) {
      DIAS.forEach((dia, i) => {
        const prevDate = addDays(addWeeks(weekStart, -weeksBack), i);
        if (isHoliday(prevDate).holiday || isBlockedDate(prevDate, bloqueios).blocked) {
          const targetDate = getNextNonHolidayWeekday(prevDate, bloqueios);
          const currentWeekDate = addDays(weekStart, i);
          if (isSameDay(targetDate, currentWeekDate)) {
            const rescheduled = openTurmas.filter(t => {
              if (t.dias_semana !== dia) return false;
              if (t.data_inicio) {
                const [y, m, d] = t.data_inicio.split('-').map(Number);
                if (new Date(currentWeekDate.getFullYear(), currentWeekDate.getMonth(), currentWeekDate.getDate()) < new Date(y, m - 1, d)) return false;
              }
              return true;
            });
            const existingIds = new Set(slots[dia].turmas.map(t => t.id));
            const uniqueRescheduled = rescheduled.filter(t => !existingIds.has(t.id));
            slots[dia].rescheduled = [...slots[dia].rescheduled, ...uniqueRescheduled];
          }
        }
      });
    }

    Object.keys(slots).forEach(d => {
      slots[d].turmas.sort((a, b) => (parseStartHour(a.horario) ?? 0) - (parseStartHour(b.horario) ?? 0));
      slots[d].rescheduled.sort((a, b) => (parseStartHour(a.horario) ?? 0) - (parseStartHour(b.horario) ?? 0));
    });
    return slots;
  }, [turmas, weekStart, weekDays, bloqueios, livros]);

  const isChamadaPendente = useCallback((turmaId: string, date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const aula = turmaAulas.find(a => a.turma_id === turmaId && a.data_prevista === dateStr);
    if (!aula) return false;
    return aula.status === 'agendada' && isBefore(date, startOfToday());
  }, [turmaAulas]);

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-4 flex-wrap">
            <h1 className="text-2xl font-bold text-foreground">Turmas</h1>
            <AdminFilters escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter} regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter} />
          </div>
          <div className="flex gap-2 items-center">
            {turmasEncerradas.length > 0 && (
              <button
                onClick={() => setShowEncerradasHistory(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium backdrop-blur-md bg-white/10 dark:bg-white/5 border border-white/20 shadow-sm hover:bg-white/20 dark:hover:bg-white/10 transition-all"
              >
                <History className="h-4 w-4" />
                Turmas Encerradas
                <Badge variant="secondary" className="ml-1">{turmasEncerradas.length}</Badge>
              </button>
            )}
            <Button variant="secondary" onClick={() => setShowAulaAvulsa(true)}><Plus className="h-4 w-4 mr-2" />Aula Avulsa</Button>
            <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-2" />Nova Turma</Button>
            <Button variant="outline" onClick={() => setShowCreateExisting(true)}><Plus className="h-4 w-4 mr-2" />Turma Existente</Button>
          </div>
        </div>

        {/* Banner global: turmas com cronograma incompleto */}
        {podeReparar && turmasInconsistentes.length > 0 && (
          <Card
            role="button"
            tabIndex={0}
            onClick={() => setShowInconsistentesList(true)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShowInconsistentesList(true); } }}
            className="border-destructive/40 bg-destructive/5 cursor-pointer hover:bg-destructive/10 transition-colors"
          >
            <CardContent className="p-3 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2 text-sm">
                <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-foreground">
                    {turmasInconsistentes.length} {turmasInconsistentes.length === 1 ? 'turma com cronograma incompleto' : 'turmas com cronograma incompleto'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Clique para ver a lista e reparar cada turma sem perder presenças.
                  </p>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); setShowInconsistentesList(true); }}>
                Ver turmas
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Weekly Calendar */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                <h2 className="font-semibold text-foreground">Calendário Semanal</h2>
                 <Button variant="outline" size="sm" onClick={() => setShowBloqueios(true)} className="ml-2">
                   <CalendarOff className="h-4 w-4 mr-1" />Feriados e Férias
                 </Button>
                 <Button 
                   variant={filterPendente ? 'default' : 'outline'} 
                   size="sm" 
                   onClick={() => setFilterPendente(!filterPendente)}
                   className={cn("ml-1", filterPendente && "bg-orange-500 hover:bg-orange-600 text-white")}
                 >
                   <AlertTriangle className="h-4 w-4 mr-1" />Chamada Pendente
                 </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon" onClick={() => setWeekStart(subWeeks(weekStart, 1))}><ChevronLeft className="h-4 w-4" /></Button>
                <span className="text-sm font-medium text-foreground min-w-[180px] text-center">
                  {format(weekStart, "dd MMM", { locale: ptBR })} — {format(addDays(weekStart, 5), "dd MMM yyyy", { locale: ptBR })}
                </span>
                <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, 1))}><ChevronRight className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}>Hoje</Button>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {weekDays.map(({ dia, date, isHoliday: isH, holidayName }) => {
                const allTurmasForDay = [...calendarSlots[dia].turmas, ...calendarSlots[dia].rescheduled];
                return (
                  <div key={dia} className="space-y-2">
                    <div className={cn(
                      "text-center rounded-md py-1.5",
                      isToday(date) ? "bg-primary text-primary-foreground font-bold" : "bg-muted text-muted-foreground font-semibold",
                      isH && "bg-destructive/10"
                    )}>
                      <div className="text-sm">{dia} {format(date, "dd/MM")}</div>
                    </div>
                    {isH ? (
                      <div className="text-center text-xs text-destructive py-4 px-1">🚫 {holidayName}</div>
                    ) : (
                      (() => {
                        const displayTurmas = filterPendente 
                          ? allTurmasForDay.filter(t => isChamadaPendente(t.id, date))
                          : allTurmasForDay;
                        return displayTurmas.length === 0 ? (
                          <div className="text-center text-xs text-muted-foreground py-4">—</div>
                        ) : displayTurmas.map(turma => {
                          const curso = cursos.find(c => c.id === turma.curso_id);
                          const livro = livros.find(l => l.id === turma.livro_id);
                          const pendente = isChamadaPendente(turma.id, date);
                          return (
                            <button
                              key={turma.id}
                              onClick={() => setShowDetail(turma.id)}
                              className={cn(
                                "w-full text-left rounded-lg p-2 border transition-all hover:scale-[1.02] hover:shadow-md",
                                pendente && "border-orange-500 bg-orange-500/15"
                              )}
                              style={!pendente ? { borderColor: curso?.cor || 'hsl(var(--border))', backgroundColor: `${curso?.cor || '#6366f1'}15` } : undefined}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="text-xs font-semibold text-foreground truncate">{turma.nome}</div>
                                <div className="flex items-center gap-1">
                                  {pendente && (
                                    <Badge className="bg-orange-500/20 text-orange-600 dark:text-orange-400 text-[8px] px-1 py-0 h-4">⚠ Pendente</Badge>
                                  )}
                                  <Badge variant="secondary" className="text-[9px] px-1 py-0 h-4 shrink-0">
                                    Step {getCurrentStepFromAulas(turma.id)}{livro ? `/${getRegularSteps(livro.id)}` : ''}
                                  </Badge>
                                </div>
                              </div>
                              <div className="text-[10px] text-muted-foreground">{turma.horario || '—'}</div>
                              <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-0.5">
                                <span className="truncate">{professores.find(p => p.user_id === turma.professor_id)?.nome?.split(' ')[0] || '—'}</span>
                                <span className="flex items-center gap-0.5 shrink-0">
                                  <Users className="h-3 w-3" />
                                  {turmaAlunos.filter(ta => ta.turma_id === turma.id && ta.status === 'ativo').length}
                                </span>
                              </div>
                            </button>
                          );
                        });
                      })()
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Filters for turma list */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar turma..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="aberta">Ativa</SelectItem>
              <SelectItem value="finalizada">Encerrada</SelectItem>
            </SelectContent>
          </Select>
          <Select value={cursoFilter} onValueChange={setCursoFilter}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Curso" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Cursos</SelectItem>
              {cursos.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={diaFilter} onValueChange={setDiaFilter}>
            <SelectTrigger className="w-[120px]"><SelectValue placeholder="Dia" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Dias</SelectItem>
              {DIAS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={professorFilter} onValueChange={setProfessorFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Professor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Professores</SelectItem>
              {professores.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Turma list */}
        <div className="grid gap-3">
          {filteredTurmas.map((turma) => {
            const curso = cursos.find(c => c.id === turma.curso_id);
            const livro = livros.find(l => l.id === turma.livro_id);
            const prof = professores.find(p => p.user_id === turma.professor_id);
            const alunosCount = turmaAlunos.filter(ta => ta.turma_id === turma.id && ta.status === 'ativo').length;
            const regSteps = getRegularSteps(livro?.id || null);
            const regCurrent = getCurrentStepFromAulas(turma.id);
            const progress = regSteps > 0 ? (regCurrent / regSteps) * 100 : 0;
            return (
              <Card key={turma.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setShowDetail(turma.id)}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-foreground">{turma.nome}</h3>
                        <Badge variant={turma.status === 'aberta' ? 'default' : 'secondary'}>
                          {turma.status === 'aberta' ? 'Ativa' : 'Encerrada'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
                        {curso && <span style={{ color: curso.cor }}>{curso.nome}</span>}
                        {livro && <span>📖 {livro.nome}</span>}
                        {prof && <span>👨‍🏫 {prof.nome}</span>}
                        {turma.dias_semana && <span>📅 {turma.dias_semana}</span>}
                        {turma.horario && <span>🕐 {turma.horario}</span>}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                        <span>👥 {alunosCount}/{turma.max_alunos || 10}</span>
                        <span>📊 Step {getCurrentStepFromAulas(turma.id)}/{livro ? getRegularSteps(livro.id) : '?'}</span>
                        {turma.data_inicio && <span>📆 Início: {format(new Date(turma.data_inicio + 'T12:00:00'), 'dd/MM/yyyy')}</span>}
                        {(() => {
                          const turmaAulasForThis = turmaAulas.filter(a => a.turma_id === turma.id && !(a as any).is_extra && a.status !== 'cancelada' && a.status !== 'reagendada');
                          const lastAula = turmaAulasForThis.length > 0
                            ? turmaAulasForThis.reduce((max, a) => a.step_numero > max.step_numero ? a : max, turmaAulasForThis[0])
                            : null;
                          if (lastAula) {
                            return <span>📅 Término: {format(new Date(lastAula.data_prevista + 'T12:00:00'), 'dd/MM/yyyy')}</span>;
                          }
                          return null;
                        })()}
                      </div>
                      {/* Progress bar */}
                      <div className="w-full bg-muted rounded-full h-1.5 mt-1">
                        <div className="bg-primary h-1.5 rounded-full transition-all" style={{ width: `${Math.min(progress, 100)}%` }} />
                      </div>
                    </div>
                    <div className="flex gap-2" onClick={e => e.stopPropagation()}>
                      <Button variant="outline" size="sm" onClick={() => openChamada(turma.id)}>
                        <CheckCircle className="h-4 w-4 mr-1" />Chamada
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => deleteTurma(turma.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {filteredTurmas.length === 0 && (
            <p className="text-center text-muted-foreground py-8">Nenhuma turma encontrada.</p>
          )}
        </div>

        {/* ============ DETAIL DIALOG ============ */}
        <Dialog open={!!showDetail} onOpenChange={() => setShowDetail(null)}>
          <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                {detailTurma?.nome || 'Turma'}
                {detailTurma && (
                  <Badge variant={detailTurma.status === 'aberta' ? 'default' : 'secondary'}>
                    {detailTurma.status === 'aberta' ? 'Ativa' : 'Encerrada'}
                  </Badge>
                )}
              </DialogTitle>
            </DialogHeader>
            {detailTurma && (
              <div className="flex-1 overflow-hidden flex flex-col">
                {/* Header info */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-sm">
                  <div className="bg-muted rounded-lg px-3 py-2">
                    <span className="text-xs text-muted-foreground block">Curso</span>
                    <span className="font-medium text-foreground">{detailCurso?.nome || '—'}</span>
                  </div>
                  <div className="bg-muted rounded-lg px-3 py-2">
                    <span className="text-xs text-muted-foreground block">Livro</span>
                    <span className="font-medium text-foreground">{detailLivro?.nome || '—'}</span>
                  </div>
                  <div className="bg-muted rounded-lg px-3 py-2">
                    <span className="text-xs text-muted-foreground block">Professor</span>
                    <span className="font-medium text-foreground">{detailProfessor?.nome || '—'}</span>
                  </div>
                  <div className="bg-muted rounded-lg px-3 py-2">
                    <span className="text-xs text-muted-foreground block">Horário</span>
                    <span className="font-medium text-foreground">{detailTurma.dias_semana} • {detailTurma.horario || '—'}</span>
                  </div>
                </div>

                {/* Action toolbar */}
                <div className="flex flex-wrap gap-2 mb-3">
                  <Button size="sm" variant="outline" onClick={() => { setShowAddAluno(detailTurma.id); }}>
                    <UserPlus className="h-3.5 w-3.5 mr-1" />Adicionar Aluno
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => openChamada(detailTurma.id)}>
                    <CheckCircle className="h-3.5 w-3.5 mr-1" />Registrar Chamada
                  </Button>
                  {detailTurma.aula_atual > 0 && (
                    <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => setShowUndoChamada(true)}>
                      <Undo2 className="h-3.5 w-3.5 mr-1" />Desfazer Chamada
                    </Button>
                  )}
                  {detailTurma.status === 'aberta' && totalSemanas > 0 && detailTurma.aula_atual >= totalSemanas && (
                    <Button size="sm" variant="outline" onClick={() => openAdvance(detailTurma.id)}>
                      <FastForward className="h-3.5 w-3.5 mr-1" />Ir para novo livro
                    </Button>
                  )}
                  {detailTurma.status === 'aberta' && (() => {
                    const nextAula = turmaAulas
                      .filter(a => a.turma_id === detailTurma.id && a.status === 'agendada' && !(a as any).is_extra)
                      .sort((a, b) => a.data_prevista.localeCompare(b.data_prevista))[0];
                    return nextAula ? (
                      <button
                        className="reagendar-cta h-9 px-3 text-sm font-medium text-white inline-flex items-center gap-1.5"
                        onClick={() => {
                          setReagendarChoiceAula(nextAula);
                          setReagendarMode('choice');
                        }}
                      >
                        <Calendar className="h-3.5 w-3.5" />Reagendar Aula
                      </button>
                    ) : null;
                  })()}
                  {detailTurma.status === 'aberta' && (
                    <Button size="sm" variant="outline" onClick={() => setShowEncerrarConfirm(detailTurma.id)}>
                      <Square className="h-3.5 w-3.5 mr-1" />Encerrar Turma
                    </Button>
                  )}
                  {podeReparar && cronogramaIncompleto && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-destructive/40 text-destructive hover:bg-destructive/10"
                      onClick={() => setShowRepararCronograma(detailTurma.id)}
                    >
                      <AlertTriangle className="h-3.5 w-3.5 mr-1" />Reparar Cronograma
                    </Button>
                  )}
                </div>

                <Tabs value={detailTab} onValueChange={setDetailTab} className="flex-1 overflow-hidden flex flex-col">
                  <TabsList>
                    <TabsTrigger value="diary">Diário de Classe</TabsTrigger>
                    <TabsTrigger value="schedule">Cronograma</TabsTrigger>
                    <TabsTrigger value="feedbacks">Feedbacks</TabsTrigger>
                    <TabsTrigger value="students">Alunos</TabsTrigger>
                    <TabsTrigger value="settings">Configurações</TabsTrigger>
                  </TabsList>

                  {/* DIARY TAB — Main grid */}
                  <TabsContent value="diary" className="flex-1 overflow-auto">
                    <TooltipProvider>
                      <ScrollArea className="w-full max-h-[60vh]">
                        <div className="min-w-[800px]">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead className="sticky left-0 bg-background z-10 min-w-[140px]">Aluno</TableHead>
                                {(() => {
                                  const fallbackDates = detailTurma.data_inicio && detailTurma.dias_semana
                                    ? generateClassDates(new Date(detailTurma.data_inicio + 'T12:00:00'), detailTurma.dias_semana, bloqueios, totalSemanas)
                                    : [];
                                  return Array.from({ length: totalSemanas }, (_, i) => i + 1).map(semana => {
                                    // For rescheduled semanas, prefer the substitute record
                                    const aulasForSemana = detailAulas.filter(a => a.semana_numero === semana);
                                    const aula = aulasForSemana.length > 1
                                      ? aulasForSemana.find(a => a.status !== 'reagendada') || aulasForSemana[0]
                                      : aulasForSemana[0] || null;
                                    const isCompleted = semana <= detailTurma.aula_atual;
                                    const isCurrent = semana === detailTurma.aula_atual + 1;
                                    // If the aula is a substitute (has aula_original_id), show its date (the rescheduled date)
                                    // Otherwise show the original date
                                    const substituteAula = aulasForSemana.find(a => a.status !== 'reagendada' && (a as any).aula_original_id);
                                    const dateSource = substituteAula || aula;
                                    const dataStr = dateSource
                                      ? format(new Date(dateSource.data_prevista + 'T12:00:00'), 'dd/MM')
                                      : fallbackDates[semana - 1]
                                        ? format(fallbackDates[semana - 1], 'dd/MM')
                                        : null;
                                    // Determine label based on ped_unidades structure first, then turma_aulas
                                    const isExtra = aula && (aula as any).is_extra;
                                    const stepNum = aula?.step_numero ?? 0;
                                    // If no aula record exists, derive from ped_unidades structure
                                    let stepLabel: string;
                                    if (aula) {
                                      stepLabel = isExtra || stepNum === 0 ? 'Extra' : `S${stepNum}`;
                                    } else {
                                      // Fallback: check ped_unidades for this semana
                                      const unidade = unidades.find(u => u.livro_id === detailTurma.livro_id && u.ordem === semana - 1);
                                      if (unidade && unidade.tipo !== 'normal') {
                                        stepLabel = 'Extra';
                                      } else {
                                        // Count normal steps up to this semana from structure
                                        const normalsBefore = unidades
                                          .filter(u => u.livro_id === detailTurma.livro_id && u.ordem < semana && u.tipo === 'normal').length;
                                        stepLabel = `S${normalsBefore + 1}`;
                                      }
                                    }
                                    return (
                                      <TableHead key={semana} className={cn(
                                        "text-center min-w-[50px] text-xs",
                                        isCurrent && "bg-primary/10 font-bold",
                                        aula?.status === 'cancelada' && "bg-muted-foreground/10"
                                      )}>
                                        <Tooltip>
                                          <TooltipTrigger>
                                            <div>{stepLabel}</div>
                                            {dataStr && <div className="text-[11px] text-muted-foreground font-medium">{dataStr}</div>}
                                          </TooltipTrigger>
                                          <TooltipContent>
                                            <p>Semana {semana}{stepNum > 0 ? ` — Step ${stepNum}` : ' (Extra)'}</p>
                                            {dataStr && <p>{dataStr}</p>}
                                            {aula && <p>Status: {aula.status}</p>}
                                            {stepNum > 0 && isProvaStep(detailTurma.livro_id, stepNum) && <p className="text-destructive font-bold">📝 Prova</p>}
                                          </TooltipContent>
                                        </Tooltip>
                                      </TableHead>
                                    );
                                  });
                                })()}
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {turmaAlunosList(detailTurma.id).map(aluno => {
                                const alunoTA = turmaAlunos.find(ta => ta.turma_id === detailTurma.id && ta.aluno_id === aluno.id);
                                const stepEntrada = alunoTA?.step_entrada || 1;
                                return (
                                  <TableRow key={aluno.id}>
                                     <TableCell className="sticky left-0 bg-background z-10 text-xs font-medium">
                                      {aluno.nome}
                                    </TableCell>
                                    {Array.from({ length: totalSemanas }, (_, i) => i + 1).map(semana => {
                                      const aulasSemana = detailAulas.filter(a => a.semana_numero === semana);
                                      // Prefer the substitute (has aula_original_id) when looking up presence
                                      const aulaSubstituta = aulasSemana.find(a => a.status !== 'reagendada' && (a as any).aula_original_id);
                                      const aulaPrincipal = aulaSubstituta
                                        || aulasSemana.find(a => a.status !== 'reagendada')
                                        || aulasSemana[0];
                                      const aula = aulaPrincipal;
                                      const stepNum = aula?.step_numero || 0;
                                      // Check if semana is before student entered
                                      if (semana < stepEntrada) {
                                        return (
                                          <TableCell key={semana} className="text-center">
                                            <span className="inline-block h-3 w-3 rounded-full bg-muted-foreground/10" />
                                          </TableCell>
                                        );
                                      }
                                      // Check if aula was cancelled (no substitute exists)
                                      if (!aulaSubstituta && aula?.status === 'cancelada') {
                                        return (
                                          <TableCell key={semana} className="text-center">
                                            <span className="inline-block h-3 w-3 rounded-full bg-muted-foreground/20" title="Cancelada" />
                                          </TableCell>
                                        );
                                      }
                                      // Find presenca: try substitute date first, then any aula in this semana
                                      const candidateDates = Array.from(new Set(
                                        aulasSemana
                                          .map(a => a.data_prevista)
                                          .concat(aulasSemana.map(a => a.data_realizada).filter(Boolean) as string[])
                                      ));
                                      let presenca = candidateDates.length
                                        ? presencas.find(p => p.turma_id === detailTurma.id && p.aluno_id === aluno.id && candidateDates.includes(p.data_aula))
                                        : undefined;
                                      if (!presenca) {
                                        presenca = presencas.filter(p => p.turma_id === detailTurma.id && p.aluno_id === aluno.id)
                                          .sort((a, b) => a.data_aula.localeCompare(b.data_aula))[semana - 1];
                                      }

                                      if (semana > detailTurma.aula_atual && (!aula || aula.status === 'agendada')) {
                                        return (
                                          <TableCell key={semana} className="text-center">
                                            <span className="inline-block h-3 w-3 rounded-full bg-blue-400/30" />
                                          </TableCell>
                                        );
                                      }

                                      const tipo = presenca?.tipo || (presenca?.presente ? 'presente' : presenca?.presente === false ? 'falta' : null);
                                      const label = stepNum > 0 ? `Step ${stepNum}` : `Semana ${semana} (Extra)`;
                                      return (
                                        <TableCell key={semana} className="text-center">
                                          {(presenca as any)?.observacao ? (
                                            <Popover>
                                              <PopoverTrigger>
                                                <span className={cn(
                                                  "inline-block h-3 w-3 rounded-full cursor-pointer ring-2 ring-offset-1 ring-primary/40",
                                                  tipo ? (STATUS_COLORS[tipo] || 'bg-muted-foreground/20') : 'bg-muted-foreground/20'
                                                )} />
                                              </PopoverTrigger>
                                              <PopoverContent className="w-64 text-sm">
                                                <div className="space-y-1">
                                                  <p className="font-medium text-foreground">{aluno.nome}</p>
                                                  <p className="text-muted-foreground">{label}: {tipo || 'Sem registro'}</p>
                                                  <div className="pt-1 border-t mt-1">
                                                    <p className="text-xs text-muted-foreground">Observação:</p>
                                                    <p className="text-sm text-foreground">{(presenca as any).observacao}</p>
                                                  </div>
                                                </div>
                                              </PopoverContent>
                                            </Popover>
                                          ) : (
                                            <Tooltip>
                                              <TooltipTrigger>
                                                <span className={cn(
                                                  "inline-block h-3 w-3 rounded-full",
                                                  tipo ? (STATUS_COLORS[tipo] || 'bg-muted-foreground/20') : 'bg-muted-foreground/20'
                                                )} />
                                              </TooltipTrigger>
                                              <TooltipContent>
                                                <p>{aluno.nome}</p>
                                                <p>{label}: {tipo || 'Sem registro'}</p>
                                              </TooltipContent>
                                            </Tooltip>
                                          )}
                                        </TableCell>
                                      );
                                    })}
                                  </TableRow>
                                );
                              })}
                              {turmaAlunosList(detailTurma.id).length === 0 && (
                                <TableRow>
                                  <TableCell colSpan={totalSemanas + 1} className="text-center text-muted-foreground py-8">
                                    Nenhum aluno vinculado.
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </div>
                        <ScrollBar orientation="horizontal" />
                        <ScrollBar orientation="vertical" />
                      </ScrollArea>
                    </TooltipProvider>
                    {/* Legend */}
                    <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground flex-wrap">
                      <div className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-green-500 inline-block" /> Presente</div>
                      <div className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-red-500 inline-block" /> Falta</div>
                      <div className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-yellow-500 inline-block" /> Justificada</div>
                      <div className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-blue-400/30 inline-block" /> Agendada</div>
                      <div className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-muted-foreground/20 inline-block" /> Cancelada</div>
                      <div className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-muted-foreground/10 inline-block" /> N/A</div>
                    </div>
                  </TabsContent>

                  {/* SCHEDULE TAB */}
                  <TabsContent value="schedule" className="overflow-auto max-h-[55vh]">
                    <div className="space-y-2">
                      {detailAulas.length > 0 ? detailAulas.map(aula => {
                        const isCompleted = aula.status === 'realizada';
                        const isCancelled = aula.status === 'cancelada';
                        const isRescheduled = aula.status === 'reagendada';
                        const isExtra = (aula as any).is_extra;
                        const originalAulaId = (aula as any).aula_original_id;
                        const originalAula = originalAulaId ? detailAulas.find(a => a.id === originalAulaId) : null;
                        return (
                          <div key={aula.id} className={cn(
                            "flex items-center justify-between p-3 rounded-lg border",
                            isCompleted && "bg-green-500/5 border-green-500/20",
                            isCancelled && "bg-muted/50 border-muted-foreground/20 opacity-60",
                            isRescheduled && "bg-orange-500/5 border-orange-500/20",
                            isExtra && "bg-violet-500/5 border-violet-500/20",
                            !isCompleted && !isCancelled && !isRescheduled && !isExtra && "bg-blue-500/5 border-blue-500/20"
                          )}>
                            <div className="flex items-center gap-3">
                              <span className={cn("h-2.5 w-2.5 rounded-full", AULA_STATUS_COLORS[aula.status] || 'bg-muted-foreground/30')} />
                              <div>
                                <span className="text-sm font-medium text-foreground">
                                  Semana {aula.semana_numero} — {isExtra || aula.step_numero === 0 ? 'Extra' : `Step ${aula.step_numero}`}
                                </span>
                                {aula.step_numero > 0 && isProvaStep(detailTurma.livro_id, aula.step_numero) && !isExtra && (
                                  <Badge variant="destructive" className="ml-2 text-[10px]">Prova</Badge>
                                )}
                                {isRescheduled && <Badge variant="outline" className="ml-2 text-[10px] text-orange-500">Reagendada</Badge>}
                                {isExtra && <Badge variant="outline" className="ml-2 text-[10px] text-violet-500">{(aula as any).observacao_extra || 'Avulsa'}</Badge>}
                                {originalAula && (
                                  <span className="ml-2 text-[10px] text-muted-foreground">
                                    (orig: {format(new Date(originalAula.data_prevista + 'T12:00:00'), 'dd/MM')})
                                  </span>
                                )}
                              </div>
                              <span className="text-sm text-muted-foreground">
                                {format(new Date(aula.data_prevista + 'T12:00:00'), 'dd/MM/yyyy (EEE)', { locale: ptBR })}
                              </span>
                              {aula.data_realizada && (
                                <span className="text-xs text-green-600">Realizada: {format(new Date(aula.data_realizada + 'T12:00:00'), 'dd/MM')}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <Badge variant="outline" className="text-[10px]">{aula.status}</Badge>
                              {(aula.status === 'agendada' || aula.status === 'realizada') && (
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7" title="Editar data">
                                      <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                                    </Button>
                                  </PopoverTrigger>
                                  <PopoverContent className="w-auto p-0" align="end">
                                    <CalendarComponent
                                      mode="single"
                                      selected={new Date(aula.data_prevista + 'T12:00:00')}
                                      onSelect={(date) => {
                                        if (date) editarDataAula(aula.id, date);
                                      }}
                                      initialFocus
                                      className="p-3 pointer-events-auto"
                                    />
                                  </PopoverContent>
                                </Popover>
                              )}
                              {aula.status === 'agendada' && (
                                <>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowCancelAula(aula)}>
                                    <XCircle className="h-3.5 w-3.5 text-destructive" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => {
                                    setReagendarChoiceAula(aula);
                                    setReagendarMode('choice');
                                  }}>
                                    <Clock className="h-3.5 w-3.5 text-orange-500" />
                                  </Button>
                                </>
                              )}
                              {aula.status === 'agendada' && (aula as any).aula_original_id && (
                                <Button variant="ghost" size="icon" className="h-7 w-7" title="Desfazer Reagendamento" onClick={() => {
                                  setShowUndoReagendarConfirm(aula);
                                }}>
                                  <RotateCcw className="h-3.5 w-3.5 text-muted-foreground" />
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      }) : (
                        <p className="text-sm text-muted-foreground text-center py-8">
                          Nenhuma aula agendada. {detailTurma.data_inicio && detailTurma.dias_semana ? 'O calendário será gerado ao salvar.' : 'Defina a data de início e dia da semana.'}
                        </p>
                      )}
                    </div>
                  </TabsContent>

                  {/* FEEDBACKS TAB */}
                  <TabsContent value="feedbacks" className="overflow-auto max-h-[55vh]">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-medium text-foreground">Feedbacks Pedagógicos</div>
                      </div>
                      {feedbackData.length > 0 ? (
                        <div className="space-y-2">
                          {(() => {
                            const grouped = feedbackData.reduce((acc, fb) => {
                              const key = fb.aula_numero;
                              if (!acc[key]) acc[key] = [];
                              acc[key].push(fb);
                              return acc;
                            }, {} as Record<number, AulaFeedback[]>);
                            return Object.entries(grouped)
                              .sort(([a], [b]) => Number(b) - Number(a))
                              .map(([aulaNum, fbs]) => {
                                const aula = detailAulas.find(a => a.step_numero === Number(aulaNum));
                                const dateStr = aula ? format(new Date(aula.data_prevista + 'T12:00:00'), 'dd/MM/yyyy') : '';
                                return (
                                  <div key={aulaNum} className="border rounded-lg p-3 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <div className="text-sm font-medium text-foreground">
                                        Step {aulaNum} {dateStr && <span className="text-muted-foreground font-normal">— {dateStr}</span>}
                                      </div>
                                      {fbs[0]?.nota && (
                                        <Badge variant="outline" className="text-xs">
                                          <Star className="h-3 w-3 mr-1 text-yellow-500" />Nota: {fbs[0].nota}
                                        </Badge>
                                      )}
                                    </div>
                                    {fbs[0]?.feedback && (
                                      <p className="text-sm text-muted-foreground">{fbs[0].feedback}</p>
                                    )}
                                    <div className="text-xs text-muted-foreground">
                                      {fbs.length} aluno(s) • {fbs[0]?.created_by ? getProfileName(fbs[0].created_by) : ''}
                                    </div>
                                    <Button variant="ghost" size="sm" className="text-destructive h-7 text-xs" onClick={async () => {
                                      const ids = fbs.map(f => f.id);
                                      await supabase.from('turma_aula_feedback').delete().in('id', ids);
                                      fetchFeedbackForTurma(detailTurma.id);
                                      toast({ title: 'Feedback removido' });
                                    }}>
                                      <Trash2 className="h-3 w-3 mr-1" />Remover
                                    </Button>
                                  </div>
                                );
                              });
                          })()}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground text-center py-8">
                          Nenhum feedback registrado. Feedbacks podem ser lançados ao registrar a chamada.
                        </p>
                      )}
                    </div>
                  </TabsContent>

                  {/* STUDENTS TAB */}
                  <TabsContent value="students" className="overflow-auto max-h-[55vh]">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-sm font-medium text-foreground">
                          Alunos Ativos ({turmaAlunosList(detailTurma.id).length}/{detailTurma.max_alunos || 10})
                        </div>
                        {turmaAlunosList(detailTurma.id).some(a => {
                          const ta = turmaAlunos.find(t => t.turma_id === detailTurma.id && t.aluno_id === a.id);
                          return !ta?.step_entrada;
                        }) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setBulkStepValue(1);
                              setShowSetStepAll(detailTurma.id);
                            }}
                          >
                            Definir Step de entrada para todos
                          </Button>
                        )}
                      </div>
                      {turmaAlunosList(detailTurma.id).map(a => {
                        const ta = turmaAlunos.find(t => t.turma_id === detailTurma.id && t.aluno_id === a.id);
                        const totalPresencas = presencas.filter(p => p.turma_id === detailTurma.id && p.aluno_id === a.id);
                        const presentes = totalPresencas.filter(p => p.tipo === 'presente' || p.presente).length;
                        const freq = totalPresencas.length > 0 ? Math.round((presentes / totalPresencas.length) * 100) : 0;
                        return (
                          <div key={a.id} className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                            <div>
                              <div className="text-sm font-medium text-foreground">{a.nome}</div>
                              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                <span>Freq: {freq}%</span>
                                {ta?.step_entrada && <span>Entrada no Step {ta.step_entrada}</span>}
                                {ta?.data_entrada && <span>Desde {format(new Date(ta.data_entrada + 'T12:00:00'), 'dd/MM/yyyy')}</span>}
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                title="Ajustar entrada / lançar presenças retroativas"
                                onClick={() => ta && setShowAjustarEntrada({
                                  turmaId: detailTurma.id,
                                  turmaAlunoId: ta.id,
                                  alunoId: a.id,
                                  alunoNome: a.nome,
                                  stepEntrada: ta.step_entrada,
                                })}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowTransfer({ turmaId: detailTurma.id, alunoId: a.id })}>
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeAlunoFromTurma(detailTurma.id, a.id)}>
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}

                      {/* Historical students */}
                      {(() => {
                        const historicalTAs = turmaAlunos.filter(ta => ta.turma_id === detailTurma.id && ta.status !== 'ativo');
                        if (historicalTAs.length === 0) return null;
                        return (
                          <div className="pt-3 border-t">
                            <div className="text-sm font-medium text-muted-foreground mb-2">Histórico</div>
                            {historicalTAs.map(ta => {
                              const aluno = alunos.find(a => a.id === ta.aluno_id);
                              return (
                                <div key={ta.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/20 mb-1">
                                  <div className="text-sm text-muted-foreground">{aluno?.nome || 'Aluno'}</div>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="text-[10px]">{ta.status}</Badge>
                                    {ta.data_saida && <span className="text-[10px] text-muted-foreground">{format(new Date(ta.data_saida + 'T12:00:00'), 'dd/MM/yyyy')}</span>}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  </TabsContent>

                  {/* SETTINGS TAB */}
                  <TabsContent value="settings" className="overflow-auto max-h-[55vh]">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-muted rounded-lg p-3 space-y-1">
                        <div className="text-xs text-muted-foreground">Curso</div>
                        <Select value={detailTurma.curso_id || ''} onValueChange={(v) => {
                          const firstLivro = livros.find(l => l.curso_id === v);
                          updateTurma(detailTurma.id, { curso_id: v, livro_id: firstLivro?.id || null, nome: firstLivro?.nome || detailTurma.nome } as any);
                        }}>
                          <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>{cursos.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="bg-muted rounded-lg p-3 space-y-1">
                        <div className="text-xs text-muted-foreground">Módulo</div>
                        <Select value={detailTurma.livro_id || ''} onValueChange={(v) => {
                          const livro = livros.find(l => l.id === v);
                          updateTurma(detailTurma.id, { livro_id: v, nome: livro?.nome || detailTurma.nome } as any);
                        }}>
                          <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>{livros.filter(l => l.curso_id === detailTurma.curso_id).map(l => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="bg-muted rounded-lg p-3 space-y-1">
                        <div className="text-xs text-muted-foreground">Professor</div>
                        <Select value={detailTurma.professor_id || ''} onValueChange={(v) => updateTurma(detailTurma.id, { professor_id: v } as any)}>
                          <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>{professores.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="bg-muted rounded-lg p-3 space-y-1">
                        <div className="text-xs text-muted-foreground">Dia da semana</div>
                        <div className="flex gap-1 flex-wrap">
                          {DIAS.map(dia => (
                            <Toggle key={dia} size="sm" pressed={detailTurma.dias_semana === dia}
                              onPressedChange={(pressed) => {
                                if (pressed && detailTurma.dias_semana !== dia) {
                                  setPendingDiaSemana({ turmaId: detailTurma.id, dia });
                                }
                              }}
                              className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground text-xs px-2 h-7"
                            >{dia}</Toggle>
                          ))}
                        </div>
                      </div>
                      <div className="bg-muted rounded-lg p-3 space-y-1">
                        <div className="text-xs text-muted-foreground">Horário</div>
                        <Select value={detailTurma.horario?.split(' ')[0] || ''} onValueChange={(v) => updateTurma(detailTurma.id, { horario: formatHorario(v) } as any)}>
                          <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>{HORARIOS.map(h => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="bg-muted rounded-lg p-3 space-y-1">
                        <div className="text-xs text-muted-foreground">Data de Início</div>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className="w-full justify-start text-left font-normal h-8 text-sm">
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {detailTurma.data_inicio ? format(new Date(detailTurma.data_inicio + 'T12:00:00'), "dd/MM/yyyy") : "Sem data"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <CalendarComponent mode="single"
                              selected={detailTurma.data_inicio ? new Date(detailTurma.data_inicio + 'T12:00:00') : undefined}
                              onSelect={(date) => date && updateTurma(detailTurma.id, { data_inicio: format(date, 'yyyy-MM-dd') } as any)}
                              initialFocus className="p-3 pointer-events-auto"
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div className="bg-muted rounded-lg p-3">
                        <div className="text-xs text-muted-foreground">Progresso</div>
                        <div className="font-medium text-foreground">Step {getCurrentStepFromAulas(detailTurma.id)}/{regularSteps || '?'} • Semana {detailTurma.aula_atual}/{totalSemanas || '?'}</div>
                      </div>
                      <div className="bg-muted rounded-lg p-3">
                        <div className="text-xs text-muted-foreground">Observações</div>
                        <Textarea
                          placeholder="Observações da turma..."
                          value={detailTurma.observacoes || ''}
                          onChange={e => updateTurma(detailTurma.id, { observacoes: e.target.value } as any)}
                          className="mt-1 text-sm min-h-[60px]"
                        />
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ============ CHAMADA (ATTENDANCE) DIALOG ============ */}
        <Dialog open={!!showChamada} onOpenChange={() => setShowChamada(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>
              {(() => {
                const turma = turmas.find(t => t.id === showChamada);
                if (!turma) return 'Registrar Chamada';
                const currentSemana = turma.aula_atual + 1;
                const aula = turmaAulas.find(a => a.turma_id === showChamada && a.semana_numero === currentSemana);
                const dateStr = aula ? format(new Date(aula.data_prevista + 'T12:00:00'), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy');
                const stepLabel = aula && aula.step_numero > 0 ? `Step ${aula.step_numero}` : `Semana ${currentSemana} (Extra)`;
                return `Registrar Chamada — ${stepLabel} — ${dateStr}`;
              })()}
            </DialogTitle></DialogHeader>
            {showChamada && (
              <div className="space-y-4">
                <div className="space-y-2 max-h-[50vh] overflow-auto">
                  {turmaAlunosList(showChamada).map(a => (
                    <div key={a.id} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-foreground">{a.nome}</span>
                        <Select
                          value={chamadaMap[a.id]?.tipo || 'presente'}
                          onValueChange={(v) => setChamadaMap(prev => ({ ...prev, [a.id]: { ...prev[a.id], tipo: v } }))}
                        >
                          <SelectTrigger className="w-[160px] h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="presente">✅ Presente</SelectItem>
                            <SelectItem value="falta">❌ Falta</SelectItem>
                            <SelectItem value="falta_justificada">⚠️ Falta Justificada</SelectItem>
                            <SelectItem value="reposicao">🔄 Reposição</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Textarea
                        placeholder="Observação..."
                        value={chamadaMap[a.id]?.observacao || ''}
                        onChange={(e) => setChamadaMap(prev => ({ ...prev, [a.id]: { ...prev[a.id], observacao: e.target.value } }))}
                        className="text-xs min-h-[60px]"
                        rows={3}
                      />
                    </div>
                  ))}
                </div>
                <div className="border-t pt-3 space-y-2">
                  <div className="text-sm font-medium text-foreground flex items-center gap-1">
                    <MessageSquare className="h-4 w-4" />Feedback da Aula (opcional)
                  </div>
                  <Textarea
                    placeholder="Escreva aqui o feedback geral da aula para os alunos presentes..."
                    value={chamadaFeedback}
                    onChange={e => setChamadaFeedback(e.target.value)}
                    className="min-h-[60px] text-sm"
                  />
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-xs text-muted-foreground">Nota (1-10):</label>
                    <Input
                      type="number"
                      min={1}
                      max={10}
                      value={chamadaFeedbackNota}
                      onChange={e => setChamadaFeedbackNota(e.target.value ? Number(e.target.value) : '')}
                      className="h-8 w-20 text-sm"
                      placeholder="—"
                    />
                    <label className="text-xs text-muted-foreground ml-2">Data da aula:</label>
                    {(() => {
                      const validAulas = turmaAulas.filter(
                        a => a.turma_id === showChamada && a.status !== 'cancelada' && a.status !== 'reagendada'
                      );
                      const validDates = new Set(validAulas.map(a => a.data_realizada || a.data_prevista));
                      return (
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" size="sm" className={cn("h-8 text-xs justify-start font-normal", !chamadaFeedbackData && "text-muted-foreground")}>
                              <CalendarIcon className="h-3 w-3 mr-1" />
                              {chamadaFeedbackData ? format(chamadaFeedbackData, 'dd/MM/yyyy') : 'Hoje (padrão)'}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <CalendarComponent
                              mode="single"
                              selected={chamadaFeedbackData}
                              onSelect={setChamadaFeedbackData}
                              disabled={(date) => !validDates.has(format(date, 'yyyy-MM-dd'))}
                              initialFocus
                              className={cn("p-3 pointer-events-auto")}
                            />
                            {chamadaFeedbackData && (
                              <div className="p-2 border-t">
                                <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => setChamadaFeedbackData(undefined)}>
                                  Limpar (usar aula atual)
                                </Button>
                              </div>
                            )}
                          </PopoverContent>
                        </Popover>
                      );
                    })()}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Por padrão, o feedback é registrado na aula atual. Selecione uma data para lançar feedback retroativo de uma aula passada.
                  </p>
                </div>
                <Button className="w-full" onClick={saveChamada}>Salvar Chamada</Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ============ ADD ALUNO DIALOG ============ */}
        <Dialog open={!!showAddAluno} onOpenChange={(open) => { if (!open) { setShowAddAluno(null); setAddAlunoSearch(''); } }}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Adicionar Aluno à Turma</DialogTitle></DialogHeader>
            {showAddAluno && (() => {
              const alunosNaTurma = turmaAlunosList(showAddAluno);
              const alunosDisponiveis = alunos
                .filter(a => a.status === 'ativo' && !turmaAlunos.some(ta => ta.turma_id === showAddAluno && ta.aluno_id === a.id && ta.status === 'ativo'))
                .filter(a => !addAlunoSearch || a.nome.toLowerCase().includes(addAlunoSearch.toLowerCase()));
              return (
                <div className="space-y-4">
                  <div className="space-y-2 max-h-40 overflow-auto">
                    {alunosNaTurma.map(a => (
                      <div key={a.id} className="flex items-center justify-between p-2 rounded bg-muted">
                        <span className="text-sm text-foreground">{a.nome}</span>
                        <Button variant="ghost" size="sm" onClick={() => removeAlunoFromTurma(showAddAluno, a.id)}>
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar aluno pelo nome..."
                      value={addAlunoSearch}
                      onChange={e => setAddAlunoSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <div className="max-h-48 overflow-auto border rounded-md">
                    {alunosDisponiveis.length === 0 ? (
                      <div className="p-3 text-center space-y-1">
                        <p className="text-sm text-muted-foreground">Nenhum aluno encontrado</p>
                        <p className="text-xs text-muted-foreground">
                          Aluno já está em outra turma? Use o botão <span className="font-semibold text-foreground">Transferir Aluno</span>.
                        </p>
                      </div>
                    ) : (
                      alunosDisponiveis.map(a => (
                        <button
                          key={a.id}
                          type="button"
                          className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-accent text-left border-b last:border-b-0"
                          onClick={async () => {
                            await addAlunoToTurma(showAddAluno!, a.id);
                            setAddAlunoSearch('');
                          }}
                        >
                          <span>{a.nome}</span>
                          <UserPlus className="h-3.5 w-3.5 text-muted-foreground" />
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>

        {/* ============ TRANSFER DIALOG ============ */}
        <Dialog open={!!showTransfer} onOpenChange={() => setShowTransfer(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Transferir Aluno</DialogTitle></DialogHeader>
            {showTransfer && (
              <div className="space-y-4">
                <div className="text-sm text-muted-foreground">
                  Aluno: <span className="font-medium text-foreground">{alunos.find(a => a.id === showTransfer.alunoId)?.nome}</span>
                </div>
                <Select value={transferTargetId} onValueChange={setTransferTargetId}>
                  <SelectTrigger><SelectValue placeholder="Turma destino..." /></SelectTrigger>
                  <SelectContent>
                    {turmas.filter(t => t.id !== showTransfer.turmaId && t.status === 'aberta').map(t => (
                      <SelectItem key={t.id} value={t.id}>{formatTurmaLabel(t, livros, professores)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input placeholder="Motivo da transferência..." value={transferMotivo} onChange={e => setTransferMotivo(e.target.value)} />
                <Button className="w-full" onClick={async () => {
                  if (!transferTargetId) return;
                  await transferAluno(showTransfer.alunoId, showTransfer.turmaId, transferTargetId, transferMotivo);
                  setShowTransfer(null);
                  setTransferTargetId('');
                  setTransferMotivo('');
                }} disabled={!transferTargetId}>Transferir</Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ============ CANCEL AULA DIALOG ============ */}
        <Dialog open={!!showCancelAula} onOpenChange={() => setShowCancelAula(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Cancelar Aula — {showCancelAula && showCancelAula.step_numero > 0 ? `Step ${showCancelAula.step_numero}` : `Semana ${showCancelAula?.semana_numero}`}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Input placeholder="Motivo do cancelamento..." value={cancelMotivo} onChange={e => setCancelMotivo(e.target.value)} />
              <Button className="w-full" variant="destructive" onClick={async () => {
                if (showCancelAula) {
                  await cancelarAula(showCancelAula.id, cancelMotivo);
                  setShowCancelAula(null);
                  setCancelMotivo('');
                }
              }}>Cancelar Aula</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ============ REAGENDAR CHOICE DIALOG ============ */}
        <Dialog open={reagendarMode === 'choice'} onOpenChange={() => { setReagendarMode(null); setReagendarChoiceAula(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Reagendar Aula {reagendarChoiceAula && reagendarChoiceAula.step_numero > 0 ? `— Step ${reagendarChoiceAula.step_numero}` : ''}</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">Como deseja reagendar esta aula?</p>
            <div className="grid gap-3">
              <button
                className="flex items-start gap-3 p-4 rounded-lg border hover:border-primary/50 hover:bg-accent/50 transition-colors text-left disabled:opacity-50"
                disabled={pushLoading}
                onClick={async () => {
                  if (!reagendarChoiceAula) return;
                  setPushLoading(true);
                  await reagendarAulaProximaSemana(reagendarChoiceAula.id, bloqueios);
                  setPushLoading(false);
                  setReagendarMode(null);
                  setReagendarChoiceAula(null);
                }}
              >
                <Calendar className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <div className="font-medium text-foreground">Jogar para próxima semana</div>
                  <div className="text-xs text-muted-foreground mt-1">Todas as aulas futuras serão reorganizadas automaticamente, empurrando o cronograma 1 semana.</div>
                </div>
              </button>
              <button
                className="flex items-start gap-3 p-4 rounded-lg border hover:border-primary/50 hover:bg-accent/50 transition-colors text-left"
                onClick={() => {
                  setShowReagendarAula(reagendarChoiceAula);
                  setReagendarMode(null);
                  setReagendarChoiceAula(null);
                }}
              >
                <Clock className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <div className="font-medium text-foreground">Selecionar dia e horário</div>
                  <div className="text-xs text-muted-foreground mt-1">Apenas esta aula será movida para a data e horário escolhidos, sem alterar o restante do cronograma.</div>
                </div>
              </button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ============ UNDO REAGENDAMENTO CONFIRM ============ */}
        <AlertDialog open={!!showUndoReagendarConfirm} onOpenChange={() => setShowUndoReagendarConfirm(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Desfazer Reagendamento</AlertDialogTitle>
              <AlertDialogDescription>
                Ao desfazer, a aula original será restaurada e <strong>todo o cronograma futuro será reorganizado</strong>, recuando as datas em 1 semana. Deseja continuar?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={async () => {
                if (showUndoReagendarConfirm) {
                  await desfazerReagendamentoEmLote(showUndoReagendarConfirm.id, bloqueios);
                  setShowUndoReagendarConfirm(null);
                }
              }}>
                Desfazer e Reorganizar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={!!showReagendarAula} onOpenChange={() => setShowReagendarAula(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Reagendar Aula — {showReagendarAula && showReagendarAula.step_numero > 0 ? `Step ${showReagendarAula.step_numero}` : `Semana ${showReagendarAula?.semana_numero}`}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Data original</span>
                  <span className="font-medium">{showReagendarAula && format(new Date(showReagendarAula.data_prevista + 'T12:00:00'), 'dd/MM/yyyy')}</span>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Nova data</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start", !reagendarDate && "text-muted-foreground")}>
                      <CalendarIcon className="h-4 w-4 mr-2" />
                      {reagendarDate ? format(reagendarDate, 'dd/MM/yyyy') : 'Selecione a nova data'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent mode="single" selected={reagendarDate} onSelect={setReagendarDate} initialFocus className="p-3 pointer-events-auto" />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Novo horário (opcional)</label>
                <Select value={reagendarHorario} onValueChange={setReagendarHorario}>
                  <SelectTrigger><SelectValue placeholder="Manter horário atual" /></SelectTrigger>
                  <SelectContent>{HORARIOS.map(h => <SelectItem key={h} value={h}>{formatHorario(h)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Novo professor (opcional)</label>
                <Select value={reagendarProfessor} onValueChange={setReagendarProfessor}>
                  <SelectTrigger><SelectValue placeholder="Manter professor atual" /></SelectTrigger>
                  <SelectContent>
                    {professores.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-start gap-2 rounded-lg border p-3">
                <Checkbox
                  id="reorganizar-futuras"
                  checked={reagendarReorganizarFuturas}
                  onCheckedChange={(c) => setReagendarReorganizarFuturas(c === true)}
                />
                <div className="space-y-1">
                  <label htmlFor="reorganizar-futuras" className="text-sm font-medium text-foreground cursor-pointer">
                    Reorganizar aulas seguintes
                  </label>
                  <p className="text-xs text-muted-foreground">
                    Marque apenas para deslocar todo o cronograma futuro em +7 dias. Se desmarcado, somente esta aula será movida (recomendado para mudanças curtas — preserva o step da prova).
                  </p>
                </div>
              </div>
              <Button className="w-full" onClick={async () => {
                if (showReagendarAula && reagendarDate) {
                  await reagendarAula(showReagendarAula.id, format(reagendarDate, 'yyyy-MM-dd'), reagendarHorario || undefined, reagendarProfessor || undefined, bloqueios, reagendarReorganizarFuturas);
                  setShowReagendarAula(null);
                  setReagendarDate(undefined);
                  setReagendarHorario('');
                  setReagendarProfessor('');
                  setReagendarReorganizarFuturas(false);
                }
              }} disabled={!reagendarDate}>Reagendar</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ============ CONFIRMAR MUDANÇA DE DIA DA SEMANA ============ */}
        <AlertDialog open={!!pendingDiaSemana} onOpenChange={(open) => { if (!open) setPendingDiaSemana(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Alterar dia da semana?</AlertDialogTitle>
              <AlertDialogDescription>
                Alterar o dia da semana vai reorganizar as próximas aulas (ainda não realizadas) para <strong>{pendingDiaSemana?.dia}</strong>, mantendo a sequência de steps. As aulas já realizadas e canceladas permanecem inalteradas. Deseja continuar?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={async () => {
                if (!pendingDiaSemana) return;
                const { turmaId, dia } = pendingDiaSemana;
                setPendingDiaSemana(null);
                await updateTurma(turmaId, { dias_semana: dia } as any);
                await reorganizarCronogramaDia(turmaId, dia, bloqueios);
              }}>Confirmar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* ============ ADVANCE TURMA DIALOG ============ */}
        <Dialog open={!!showAdvance} onOpenChange={() => setShowAdvance(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Avançar a turma para livro seguinte</DialogTitle></DialogHeader>
            {showAdvance && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Selecione os alunos que avançarão para o próximo livro. A turma atual será arquivada e uma nova será criada automaticamente com todos os alunos selecionados. O histórico continuará disponível.
                </p>
                <div className="space-y-2 max-h-60 overflow-auto">
                  {turmaAlunosList(showAdvance).map(a => (
                    <div key={a.id} className="flex items-center gap-3 p-2 rounded bg-muted">
                      <Checkbox
                        checked={advanceStudents[a.id] ?? true}
                        onCheckedChange={(checked) => setAdvanceStudents(prev => ({ ...prev, [a.id]: !!checked }))}
                      />
                      <span className="text-sm text-foreground">{a.nome}</span>
                    </div>
                  ))}
                </div>
                <Button className="w-full" onClick={handleAdvance}>
                  <FastForward className="h-4 w-4 mr-2" />Ir para novo livro
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ============ CREATE DIALOG ============ */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Turma</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Select value={form.curso_id} onValueChange={(v) => setForm({ ...form, curso_id: v, livro_id: '', nome: '' })}>
                <SelectTrigger><SelectValue placeholder="Curso" /></SelectTrigger>
                <SelectContent>{cursos.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={form.livro_id} onValueChange={handleLivroChange}>
                <SelectTrigger><SelectValue placeholder="Livro (módulo)" /></SelectTrigger>
                <SelectContent>{filteredLivros.map(l => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}</SelectContent>
              </Select>
              {form.nome && <div className="text-sm text-muted-foreground">Nome: <span className="font-medium text-foreground">{form.nome}</span></div>}
              <Select value={form.professor_id} onValueChange={(v) => setForm({ ...form, professor_id: v })}>
                <SelectTrigger><SelectValue placeholder="Professor" /></SelectTrigger>
                <SelectContent>
                  {professores.length === 0 ? <SelectItem value="none" disabled>Nenhum professor</SelectItem> : professores.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Dia da semana</label>
                <div className="flex gap-1 flex-wrap">
                  {DIAS.map(dia => (
                    <Toggle key={dia} size="sm" pressed={form.dia_semana === dia}
                      onPressedChange={(pressed) => setForm(prev => ({ ...prev, dia_semana: pressed ? dia : '' }))}
                      className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                    >{dia}</Toggle>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Horário de início</label>
                <Select value={form.horario_inicio} onValueChange={(v) => setForm({ ...form, horario_inicio: v })}>
                  <SelectTrigger><SelectValue placeholder="Horário" /></SelectTrigger>
                  <SelectContent>{HORARIOS.map(h => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
                </Select>
                {form.horario_inicio && <div className="text-sm text-primary font-medium">🕐 {formatHorario(form.horario_inicio)}</div>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Data de início</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !form.data_inicio && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {form.data_inicio ? format(form.data_inicio, "dd/MM/yyyy") : <span>Selecione a data</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent mode="single" selected={form.data_inicio} onSelect={(date) => setForm({ ...form, data_inicio: date })} initialFocus className="p-3 pointer-events-auto" />
                  </PopoverContent>
                </Popover>
              </div>
              <Button className="w-full" onClick={handleCreate} disabled={!form.nome || !form.dia_semana}>Criar Turma</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ============ CREATE EXISTING DIALOG ============ */}
        <Dialog open={showCreateExisting} onOpenChange={setShowCreateExisting}>
          <DialogContent>
            <DialogHeader><DialogTitle>Cadastrar Turma Existente</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Select value={existingForm.curso_id} onValueChange={(v) => setExistingForm({ ...existingForm, curso_id: v, livro_id: '', nome: '', aula_atual: 1 })}>
                <SelectTrigger><SelectValue placeholder="Curso" /></SelectTrigger>
                <SelectContent>{cursos.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={existingForm.livro_id} onValueChange={handleExistingLivroChange}>
                <SelectTrigger><SelectValue placeholder="Livro (módulo)" /></SelectTrigger>
                <SelectContent>{existingFilteredLivros.map(l => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}</SelectContent>
              </Select>
              {existingForm.nome && <div className="text-sm text-muted-foreground">Nome: <span className="font-medium text-foreground">{existingForm.nome}</span></div>}
              <Select value={existingForm.professor_id} onValueChange={(v) => setExistingForm({ ...existingForm, professor_id: v })}>
                <SelectTrigger><SelectValue placeholder="Professor" /></SelectTrigger>
                <SelectContent>
                  {professores.length === 0 ? <SelectItem value="none" disabled>Nenhum professor</SelectItem> : professores.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Dia da semana</label>
                <div className="flex gap-1 flex-wrap">
                  {DIAS.map(dia => (
                    <Toggle key={dia} size="sm" pressed={existingForm.dia_semana === dia}
                      onPressedChange={(pressed) => setExistingForm(prev => ({ ...prev, dia_semana: pressed ? dia : '' }))}
                      className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                    >{dia}</Toggle>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Horário de início</label>
                <Select value={existingForm.horario_inicio} onValueChange={(v) => setExistingForm({ ...existingForm, horario_inicio: v })}>
                  <SelectTrigger><SelectValue placeholder="Horário" /></SelectTrigger>
                  <SelectContent>{HORARIOS.map(h => <SelectItem key={h} value={h}>{h}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Step da próxima aula</label>
                <Select value={String(existingForm.aula_atual)} onValueChange={(v) => setExistingForm({ ...existingForm, aula_atual: parseInt(v) })} disabled={!selectedExistingLivro}>
                  <SelectTrigger><SelectValue placeholder="Step" /></SelectTrigger>
                  <SelectContent>
                    {selectedExistingLivro && Array.from({ length: selectedExistingLivro.total_aulas }, (_, i) => i + 1).map(step => (
                      <SelectItem key={step} value={String(step)}>Step {step}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Data da próxima aula</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !existingForm.data_inicio && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {existingForm.data_inicio ? format(existingForm.data_inicio, "dd/MM/yyyy") : <span>Selecione a data</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent mode="single" selected={existingForm.data_inicio} onSelect={(date) => setExistingForm({ ...existingForm, data_inicio: date })} initialFocus className="p-3 pointer-events-auto" />
                  </PopoverContent>
                </Popover>
              </div>
              <Button className="w-full" onClick={handleCreateExisting} disabled={!existingForm.nome || !existingForm.dia_semana}>Cadastrar Turma</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ============ AULA AVULSA DIALOG ============ */}
        <Dialog open={showAulaAvulsa} onOpenChange={setShowAulaAvulsa}>
          <DialogContent>
            <DialogHeader><DialogTitle>Agendar Aula Avulsa</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Turma (opcional)</label>
                <Select value={aulaAvulsaForm.turma_id} onValueChange={v => setAulaAvulsaForm(f => ({ ...f, turma_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Selecione a turma (ou deixe vazio)" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nenhuma">Sem turma (avulsa independente)</SelectItem>
                    {turmas.filter(t => t.status === 'aberta').map(t => (
                      <SelectItem key={t.id} value={t.id}>
                        {formatTurmaLabel(t, livros, professores)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {(!aulaAvulsaForm.turma_id || aulaAvulsaForm.turma_id === 'nenhuma') && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Professor</label>
                  <Select value={aulaAvulsaForm.professor_id} onValueChange={v => setAulaAvulsaForm(f => ({ ...f, professor_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecione o professor" /></SelectTrigger>
                    <SelectContent>
                      {professores.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Step a ser realizado</label>
                <Input type="number" min="0" placeholder="Ex: 3 (0 para extra)" value={aulaAvulsaForm.step_numero} onChange={e => setAulaAvulsaForm(f => ({ ...f, step_numero: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Data</label>
                <Input type="date" value={aulaAvulsaForm.data} onChange={e => setAulaAvulsaForm(f => ({ ...f, data: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Horário</label>
                <Select value={aulaAvulsaForm.horario} onValueChange={v => setAulaAvulsaForm(f => ({ ...f, horario: v }))}>
                  <SelectTrigger><SelectValue placeholder="Horário" /></SelectTrigger>
                  <SelectContent>{HORARIOS.map(h => <SelectItem key={h} value={h}>{formatHorario(h)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Tipo</label>
                <Select value={aulaAvulsaForm.tipo} onValueChange={v => setAulaAvulsaForm(f => ({ ...f, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="reforco">Reforço</SelectItem>
                    <SelectItem value="reposicao">Reposição</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Observação</label>
                <Input value={aulaAvulsaForm.observacao} onChange={e => setAulaAvulsaForm(f => ({ ...f, observacao: e.target.value }))} placeholder="Detalhes da aula avulsa..." />
              </div>
              <Button className="w-full" onClick={async () => {
                if (!aulaAvulsaForm.data) return;
                const turmaId = aulaAvulsaForm.turma_id === 'nenhuma' ? null : aulaAvulsaForm.turma_id || null;
                if (!turmaId && !aulaAvulsaForm.professor_id) { toast({ title: 'Selecione um professor', variant: 'destructive' }); return; }
                const obs = `${aulaAvulsaForm.tipo === 'reforco' ? 'Reforço' : 'Reposição'}${aulaAvulsaForm.horario ? ` - ${formatHorario(aulaAvulsaForm.horario)}` : ''}${aulaAvulsaForm.observacao ? ` - ${aulaAvulsaForm.observacao}` : ''}`;
                const step = aulaAvulsaForm.step_numero ? parseInt(aulaAvulsaForm.step_numero) : undefined;
                await createAulaAvulsa(turmaId, aulaAvulsaForm.data, obs, aulaAvulsaForm.professor_id || undefined, step);
                setShowAulaAvulsa(false);
                setAulaAvulsaForm({ turma_id: '', data: '', horario: '', tipo: 'reforco', observacao: '', professor_id: '', step_numero: '' });
              }} disabled={!aulaAvulsaForm.data}>
                Agendar Aula Avulsa
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* ============ BLOQUEIOS DIALOG ============ */}
        <Dialog open={showBloqueios} onOpenChange={setShowBloqueios}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Feriados Municipais e Férias</DialogTitle></DialogHeader>
            <div className="space-y-4">
              {bloqueios.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {bloqueios.map(b => (
                    <div key={b.id} className="flex items-center justify-between p-2 rounded-md border bg-muted/50">
                      <div>
                        <div className="text-sm font-medium">{b.nome}</div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(b.data_inicio + 'T12:00:00'), 'dd/MM/yyyy')}
                          {b.data_inicio !== b.data_fim && ` — ${format(new Date(b.data_fim + 'T12:00:00'), 'dd/MM/yyyy')}`}
                          <Badge variant="outline" className="ml-2 text-[10px]">{b.tipo === 'ferias' ? 'Férias' : 'Feriado'}</Badge>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteBloqueio(b.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-2">Nenhum bloqueio cadastrado.</p>
              )}
              <div className="border-t pt-4 space-y-3">
                <h4 className="text-sm font-semibold">Novo bloqueio</h4>
                <Input placeholder="Nome (ex: Aniversário da cidade)" value={bloqueioForm.nome} onChange={e => setBloqueioForm(prev => ({ ...prev, nome: e.target.value }))} />
                <Select value={bloqueioForm.tipo} onValueChange={v => setBloqueioForm(prev => ({ ...prev, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="feriado_municipal">Feriado Municipal</SelectItem>
                    <SelectItem value="ferias">Férias</SelectItem>
                  </SelectContent>
                </Select>
                <div className="grid grid-cols-2 gap-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("justify-start text-left font-normal", !bloqueioForm.data_inicio && "text-muted-foreground")}>
                        <CalendarIcon className="h-4 w-4 mr-2" />
                        {bloqueioForm.data_inicio ? format(bloqueioForm.data_inicio, 'dd/MM/yyyy') : 'Início'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent mode="single" selected={bloqueioForm.data_inicio}
                        onSelect={d => setBloqueioForm(prev => ({ ...prev, data_inicio: d, data_fim: prev.data_fim || d }))}
                        className="p-3 pointer-events-auto" initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className={cn("justify-start text-left font-normal", !bloqueioForm.data_fim && "text-muted-foreground")}>
                        <CalendarIcon className="h-4 w-4 mr-2" />
                        {bloqueioForm.data_fim ? format(bloqueioForm.data_fim, 'dd/MM/yyyy') : 'Fim'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent mode="single" selected={bloqueioForm.data_fim}
                        onSelect={d => setBloqueioForm(prev => ({ ...prev, data_fim: d }))}
                        className="p-3 pointer-events-auto" initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <Button onClick={handleAddBloqueio} disabled={!bloqueioForm.nome || !bloqueioForm.data_inicio || !bloqueioForm.data_fim} className="w-full">
                  <Plus className="h-4 w-4 mr-2" />Adicionar Bloqueio
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* ============ UNDO CHAMADA ALERT ============ */}
        <AlertDialog open={showUndoChamada} onOpenChange={setShowUndoChamada}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Desfazer última chamada</AlertDialogTitle>
              <AlertDialogDescription>
                {detailTurma && detailTurma.aula_atual > 0 ? (() => {
                  const aulaRec = turmaAulas.find(a => a.turma_id === detailTurma.id && a.semana_numero === detailTurma.aula_atual);
                  const sn = aulaRec?.step_numero || 0;
                  const lbl = sn > 0 ? `Step ${sn}` : `Semana ${detailTurma.aula_atual} (Extra)`;
                  return (
                    <>
                      Tem certeza que deseja desfazer a chamada do <strong>{lbl}</strong>?
                      Os registros de presença serão apagados.
                      {detailTurma.livro_id && sn > 0 && isProvaStep(detailTurma.livro_id, sn) && (
                        <span className="block mt-2 text-destructive font-medium">
                          ⚠️ Este step possui prova. Provas não corrigidas serão removidas. Provas já corrigidas serão mantidas.
                        </span>
                      )}
                    </>
                  );
                })() : 'Nenhuma chamada para desfazer.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={undoChamada} disabled={undoLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {undoLoading ? 'Desfazendo...' : 'Desfazer Chamada'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Confirm Encerrar Turma */}
        <AlertDialog open={!!showEncerrarConfirm} onOpenChange={(o) => !o && setShowEncerrarConfirm(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Encerrar turma?</AlertDialogTitle>
              <AlertDialogDescription>
                Tem certeza que deseja encerrar esta turma? Você poderá reabri-la pelo histórico de turmas encerradas.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={() => showEncerrarConfirm && handleEncerrarTurma(showEncerrarConfirm)}>
                Encerrar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* History of closed turmas */}
        <Dialog open={showEncerradasHistory} onOpenChange={setShowEncerradasHistory}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Turmas Encerradas ({turmasEncerradas.length})
              </DialogTitle>
            </DialogHeader>
            <ScrollArea className="flex-1">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Turma</TableHead>
                    <TableHead>Encerrada por</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {turmasEncerradas.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">Nenhuma turma encerrada.</TableCell></TableRow>
                  ) : turmasEncerradas.map(t => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.nome}</TableCell>
                      <TableCell>{getProfileName(t.encerrada_por)}</TableCell>
                      <TableCell>{t.encerrada_em ? format(new Date(t.encerrada_em), 'dd/MM/yyyy HH:mm', { locale: ptBR }) : '—'}</TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => handleReabrirTurma(t.id)}>
                          <RotateCcw className="h-3.5 w-3.5 mr-1" />Reabrir
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </DialogContent>
        </Dialog>

        {/* ============ LISTA DE TURMAS INCONSISTENTES ============ */}
        <Dialog open={showInconsistentesList} onOpenChange={setShowInconsistentesList}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-destructive" />
                Turmas com cronograma incompleto
              </DialogTitle>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {turmasInconsistentes.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-8">Nenhuma turma inconsistente.</p>
              )}
              {turmasInconsistentes.map(({ turma, motivo }) => {
                const escolaNome = escolas.find(e => e.id === turma.escola_id)?.nome;
                return (
                  <Card key={turma.id} className="border-destructive/30">
                    <CardContent className="p-3 flex items-center justify-between gap-3 flex-wrap">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground text-sm truncate">
                          {formatTurmaLabel(turma, livros, professores)}
                        </p>
                        {escolaNome && (
                          <p className="text-xs text-muted-foreground truncate">{escolaNome}</p>
                        )}
                        <p className="text-xs text-destructive mt-1">{motivo}</p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setShowInconsistentesList(false); setShowDetail(turma.id); }}
                        >
                          Abrir turma
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => { setShowInconsistentesList(false); setShowRepararCronograma(turma.id); }}
                        >
                          Reparar agora
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>

        {/* ============ REPARAR CRONOGRAMA DIALOG ============ */}
        {showRepararCronograma && (() => {
          const turmaParaReparar = turmas.find(t => t.id === showRepararCronograma);
          if (!turmaParaReparar) return null;
          const livro = livros.find(l => l.id === turmaParaReparar.livro_id);
          const total = livro?.total_aulas || 22;
          return (
            <RepararCronogramaDialog
              open={!!showRepararCronograma}
              onClose={() => setShowRepararCronograma(null)}
              turma={turmaParaReparar}
              totalAulas={total}
              bloqueios={bloqueios}
              aulas={turmaAulas}
              onConfirm={async ({ turmaId, dataInicio, stepAtual, diaSemana, livroId }) => {
                await repararCronograma(turmaId, dataInicio, stepAtual, diaSemana, bloqueios, total, livroId);
              }}
              onExcluirAula={async (aulaId) => { await excluirAulaDoCronograma(aulaId); }}
              onAdicionarAula={async (turmaId, data, step, observacao) => { await adicionarAulaCronograma(turmaId, data, step, observacao); }}
              onEditarData={async (aulaId, novaData) => { await editarDataAula(aulaId, novaData); }}
            />
          );
        })()}

        {/* ============ AJUSTAR ENTRADA DO ALUNO ============ */}
        {showAjustarEntrada && (() => {
          const turma = allTurmas.find(t => t.id === showAjustarEntrada.turmaId);
          if (!turma) return null;
          return (
            <AjustarEntradaAlunoDialog
              open={!!showAjustarEntrada}
              onOpenChange={(v) => { if (!v) setShowAjustarEntrada(null); }}
              turmaId={showAjustarEntrada.turmaId}
              turmaAlunoId={showAjustarEntrada.turmaAlunoId}
              alunoId={showAjustarEntrada.alunoId}
              alunoNome={showAjustarEntrada.alunoNome}
              currentStepEntrada={showAjustarEntrada.stepEntrada}
              turmaStepAtual={getCurrentStepFromAulas(turma.id) || turma.aula_atual || 1}
              turmaAulas={turmaAulas}
            />
          );
        })()}

        {/* ============ DEFINIR STEP DE ENTRADA EM MASSA ============ */}
        <Dialog open={!!showSetStepAll} onOpenChange={(v) => { if (!v) setShowSetStepAll(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Definir Step de entrada para todos</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Aplica o Step de entrada apenas aos alunos ativos desta turma que ainda
                não têm o campo preenchido. Útil quando uma turma inteira começou junta.
              </p>
              <div className="space-y-2">
                <Label htmlFor="bulk-step">Step de entrada</Label>
                <Input
                  id="bulk-step"
                  type="number"
                  min={1}
                  value={bulkStepValue}
                  onChange={e => setBulkStepValue(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-32"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setShowSetStepAll(null)}>Cancelar</Button>
              <Button onClick={async () => {
                if (!showSetStepAll) return;
                await setStepEntradaTurmaAll(showSetStepAll, bulkStepValue);
                setShowSetStepAll(null);
              }}>
                Aplicar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PedagogicoLayout>
  );
}
