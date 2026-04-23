import { useState, useMemo } from 'react';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useReposicoes } from '@/hooks/useReposicoes';
import { useAlunos } from '@/hooks/useAlunos';
import { useTurmas } from '@/hooks/useTurmas';
import { usePedCursos } from '@/hooks/usePedCursos';
import { useAuth } from '@/contexts/AuthContext';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, CalendarPlus, Check, X, Undo2, Trash2, Pencil, StickyNote } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { format, startOfWeek, addDays, isSameDay, startOfDay, endOfDay, startOfMonth, endOfMonth, endOfWeek, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';

export default function Reposicoes() {
  const [escolaFilter, setEscolaFilter] = useState('all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { reposicoes: allReposicoes, createReposicao, updateReposicao, deleteReposicao } = useReposicoes();
  const reposicoes = useMemo(() => filterByEscola(allReposicoes), [allReposicoes, filterByEscola]);
  const { alunos } = useAlunos();
  const { turmas, turmaAulas, turmaAlunos, professores } = useTurmas();
  const { livros } = usePedCursos();
  const { escolaIds } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [activeTab, setActiveTab] = useState('agenda');
  const [weekOffset, setWeekOffset] = useState(0);

  // List filters
  const [situacaoFilter, setSituacaoFilter] = useState<'all' | 'pendentes' | 'agendadas' | 'realizadas' | 'canceladas'>('all');
  const [periodoFilter, setPeriodoFilter] = useState<'all' | 'hoje' | 'semana' | 'mes' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [form, setForm] = useState({
    aluno_id: '', turma_original_id: '', turma_reposicao_id: '', data_reposicao: '', motivo: '',
    tipo_cobranca: 'gratuita' as 'gratuita' | 'justificada' | 'paga',
    valor: '',
    data_vencimento: '',
  });

  // Scheduling dialog state
  const [showSchedule, setShowSchedule] = useState<string | null>(null);
  const [isEditingSchedule, setIsEditingSchedule] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    turma_reposicao_id: '', data_reposicao: '', horario_reposicao: '', professor_reposicao_id: '',
    tipo_cobranca: 'gratuita' as 'gratuita' | 'justificada' | 'paga',
    valor: '',
    data_vencimento: '',
  });

  // Presence dialog
  const [presencaTarget, setPresencaTarget] = useState<string | null>(null);
  const [presencaObs, setPresencaObs] = useState('');

  // Falta dialog
  const [faltaTarget, setFaltaTarget] = useState<string | null>(null);

  const schedulingReposicao = reposicoes.find(r => r.id === showSchedule);

  // Provas: load ped_livro_provas for exam-step detection
  const { data: livroProvas = [] } = useQuery({
    queryKey: ['ped-livro-provas'],
    queryFn: async () => {
      const { data } = await supabase.from('ped_livro_provas').select('livro_id, step_numero');
      return data || [];
    },
  });

  const isProvaStep = (livroId: string | null, step: number | null) => {
    if (!livroId || !step) return false;
    return livroProvas.some((p: any) => p.livro_id === livroId && p.step_numero === step);
  };

  // Helper: livro atual do aluno
  const getLivroAtualAluno = (alunoId: string): { livroId: string | null; livroNome: string | null } => {
    if (!alunoId) return { livroId: null, livroNome: null };
    const ta = turmaAlunos
      .filter(x => x.aluno_id === alunoId && x.status === 'ativo')
      .sort((a, b) => (b.data_entrada || '').localeCompare(a.data_entrada || ''))[0];
    if (!ta) return { livroId: null, livroNome: null };
    const turma = turmas.find(t => t.id === ta.turma_id);
    const livroId = (ta as any).livro_id || turma?.livro_id || null;
    const livro = livros.find((l: any) => l.id === livroId);
    return { livroId, livroNome: livro?.nome || null };
  };

  // Helper: gratuitas usadas no livro
  const countGratuitasUsadas = (alunoId: string, livroId: string | null): number => {
    if (!alunoId || !livroId) return 0;
    return reposicoes.filter(r =>
      r.aluno_id === alunoId &&
      r.livro_id === livroId &&
      r.tipo_cobranca === 'gratuita' &&
      r.status !== 'cancelada'
    ).length;
  };

  // Receitas vinculadas (status para badges)
  const receitaIds = useMemo(
    () => Array.from(new Set(reposicoes.map(r => r.receita_id).filter(Boolean))) as string[],
    [reposicoes]
  );
  const { data: receitasMap = {} } = useQuery({
    queryKey: ['reposicoes-receitas', receitaIds.sort().join(',')],
    enabled: receitaIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from('receitas')
        .select('id, pago, data_vencimento, valor, cancelado')
        .in('id', receitaIds);
      const map: Record<string, any> = {};
      (data || []).forEach((r: any) => { map[r.id] = r; });
      return map;
    },
  });

  // Find compatible turmas for scheduling
  const compatibleSlots = useMemo(() => {
    if (!schedulingReposicao) return [];
    const turmaOriginal = turmas.find(t => t.id === schedulingReposicao.turma_original_id);
    if (!turmaOriginal?.livro_id || !schedulingReposicao.step_faltou) return [];

    return turmas
      .filter(t => t.status === 'aberta' && t.livro_id === turmaOriginal.livro_id && t.id !== turmaOriginal.id)
      .map(t => {
        const aulaForStep = turmaAulas.find(
          a => a.turma_id === t.id && a.step_numero === schedulingReposicao.step_faltou && (a.status === 'agendada' || a.status === 'reagendada')
        );
        const bestAula = turmaAulas.find(
          a => a.turma_id === t.id && a.step_numero === schedulingReposicao.step_faltou && a.status === 'agendada'
        ) || aulaForStep;

        const prof = professores.find(p => p.user_id === t.professor_id);
        const dia = t.dias_semana || '—';

        return {
          turma: t,
          aula: bestAula,
          profNome: prof?.nome || '—',
          label: `${t.nome} – ${dia} – ${t.horario || '—'} – ${prof?.nome || '—'}`,
          aulaDate: bestAula?.data_prevista || null,
        };
      })
      .filter(s => s.aula);
  }, [schedulingReposicao, turmas, turmaAulas, professores]);

  const handleCreate = async () => {
    if (!form.aluno_id || !form.turma_original_id || escolaIds.length === 0) return;
    if (form.tipo_cobranca === 'paga') {
      if (!form.valor || Number(form.valor) <= 0 || !form.data_vencimento) {
        alert('Informe o valor e a data de vencimento da reposição paga.');
        return;
      }
    }
    const { livroId } = getLivroAtualAluno(form.aluno_id);
    await createReposicao({
      aluno_id: form.aluno_id,
      turma_original_id: form.turma_original_id,
      turma_reposicao_id: form.turma_reposicao_id || null,
      escola_id: escolaIds[0],
      data_reposicao: form.data_reposicao || null,
      motivo: form.motivo || null,
      tipo_cobranca: form.tipo_cobranca,
      valor: form.tipo_cobranca === 'paga' ? Number(form.valor) : null,
      data_vencimento: form.tipo_cobranca === 'paga' ? form.data_vencimento : null,
      livro_id: livroId,
    } as any);
    setShowCreate(false);
    setForm({
      aluno_id: '', turma_original_id: '', turma_reposicao_id: '', data_reposicao: '', motivo: '',
      tipo_cobranca: 'gratuita', valor: '', data_vencimento: '',
    });
  };

  const handleSchedule = async () => {
    if (!showSchedule) return;
    if (scheduleForm.tipo_cobranca === 'paga') {
      if (!scheduleForm.valor || Number(scheduleForm.valor) <= 0 || !scheduleForm.data_vencimento) {
        alert('Informe o valor e a data de vencimento da reposição paga.');
        return;
      }
    }
    await updateReposicao(showSchedule, {
      turma_reposicao_id: scheduleForm.turma_reposicao_id || null,
      data_reposicao: scheduleForm.data_reposicao || null,
      horario_reposicao: scheduleForm.horario_reposicao || null,
      professor_reposicao_id: scheduleForm.professor_reposicao_id || null,
      tipo_cobranca: scheduleForm.tipo_cobranca,
      valor: scheduleForm.tipo_cobranca === 'paga' ? Number(scheduleForm.valor) : null,
      data_vencimento: scheduleForm.tipo_cobranca === 'paga' ? scheduleForm.data_vencimento : null,
    } as any);
    setShowSchedule(null);
    setIsEditingSchedule(false);
    setScheduleForm({
      turma_reposicao_id: '', data_reposicao: '', horario_reposicao: '', professor_reposicao_id: '',
      tipo_cobranca: 'gratuita', valor: '', data_vencimento: '',
    });
  };

  const openScheduleDialog = (r: typeof reposicoes[0], editing = false) => {
    setShowSchedule(r.id);
    setIsEditingSchedule(editing);
    setScheduleForm({
      turma_reposicao_id: r.turma_reposicao_id || '',
      data_reposicao: r.data_reposicao || '',
      horario_reposicao: (r as any).horario_reposicao || '',
      professor_reposicao_id: (r as any).professor_reposicao_id || '',
      tipo_cobranca: (r.tipo_cobranca as any) || 'gratuita',
      valor: r.valor != null ? String(r.valor) : '',
      data_vencimento: r.data_vencimento || '',
    });
  };

  const selectCompatibleSlot = (slot: typeof compatibleSlots[0]) => {
    setScheduleForm(prev => ({
      ...prev,
      turma_reposicao_id: slot.turma.id,
      data_reposicao: slot.aulaDate || '',
      horario_reposicao: slot.turma.horario || '',
      professor_reposicao_id: slot.turma.professor_id || '',
    }));
  };

  const statusColor = (s: string) => {
    if (s === 'realizada') return 'default';
    if (s === 'cancelada') return 'destructive';
    return 'secondary';
  };

  const formatDate = (d: string | null) => {
    if (!d) return null;
    try { return format(new Date(d + 'T12:00:00'), 'dd/MM/yyyy'); } catch { return d; }
  };

  // ===== Presença / Falta handlers =====
  const openPresencaDialog = (id: string) => {
    const r = reposicoes.find(x => x.id === id);
    setPresencaObs((r as any)?.observacoes || '');
    setPresencaTarget(id);
  };

  const confirmPresenca = async () => {
    if (!presencaTarget) return;
    const r = reposicoes.find(x => x.id === presencaTarget);
    if (!r) return;

    await updateReposicao(presencaTarget, {
      presente: true,
      status: 'realizada',
      observacoes: presencaObs || null,
    } as any);

    // Detect prova step → upsert provas_pendentes
    let livroId = r.livro_id;
    if (!livroId) {
      const turmaOrig = turmas.find(t => t.id === r.turma_original_id);
      livroId = turmaOrig?.livro_id || null;
    }
    if (isProvaStep(livroId, r.step_faltou)) {
      try {
        await supabase.from('provas_pendentes').upsert([{
          turma_id: r.turma_original_id,
          aluno_id: r.aluno_id,
          livro_id: livroId,
          step_numero: r.step_faltou,
        } as any], { onConflict: 'turma_id,aluno_id,step_numero' } as any);
        queryClient.invalidateQueries({ queryKey: ['provas-pendentes'] });
        toast({ title: 'Prova gerada', description: 'Card de prova criado em /pedagogico/provas para lançar a nota.' });
      } catch (e) {
        // silent
      }
    }

    setPresencaTarget(null);
    setPresencaObs('');
  };

  const handleFaltaOnly = async () => {
    if (!faltaTarget) return;
    await updateReposicao(faltaTarget, {
      presente: false,
      status: 'pendente',
      data_reposicao: null,
      horario_reposicao: null,
      professor_reposicao_id: null,
      turma_reposicao_id: null,
    } as any);
    toast({ title: 'Aluno faltou', description: 'Reposição volta para pendente — agende um novo horário quando quiser.' });
    setFaltaTarget(null);
  };

  const handleFaltaReagendar = () => {
    if (!faltaTarget) return;
    const r = reposicoes.find(x => x.id === faltaTarget);
    setFaltaTarget(null);
    if (r) openScheduleDialog(r, true);
  };

  // Agenda data
  const now = new Date();
  const weekStart = startOfWeek(addDays(now, weekOffset * 7), { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const agendaReposicoes = useMemo(() => {
    return reposicoes.filter(r => r.data_reposicao && r.status !== 'cancelada');
  }, [reposicoes]);

  // ===== Filtered list =====
  const filteredReposicoes = useMemo(() => {
    let list = [...reposicoes];

    // Situação
    if (situacaoFilter === 'pendentes') {
      list = list.filter(r => r.status === 'pendente' && !r.data_reposicao);
    } else if (situacaoFilter === 'agendadas') {
      list = list.filter(r => r.status === 'pendente' && !!r.data_reposicao);
    } else if (situacaoFilter === 'realizadas') {
      list = list.filter(r => r.status === 'realizada');
    } else if (situacaoFilter === 'canceladas') {
      list = list.filter(r => r.status === 'cancelada');
    }

    // Período (sobre data_reposicao || data_falta)
    if (periodoFilter !== 'all') {
      let from: Date | null = null;
      let to: Date | null = null;
      const today = new Date();
      if (periodoFilter === 'hoje') {
        from = startOfDay(today); to = endOfDay(today);
      } else if (periodoFilter === 'semana') {
        from = startOfWeek(today, { weekStartsOn: 1 });
        to = endOfWeek(today, { weekStartsOn: 1 });
      } else if (periodoFilter === 'mes') {
        from = startOfMonth(today); to = endOfMonth(today);
      } else if (periodoFilter === 'custom') {
        if (customFrom) from = startOfDay(parseISO(customFrom));
        if (customTo) to = endOfDay(parseISO(customTo));
      }
      list = list.filter(r => {
        const d = r.data_reposicao || r.data_falta;
        if (!d) return false;
        const dt = parseISO(d);
        if (from && dt < from) return false;
        if (to && dt > to) return false;
        return true;
      });
    }

    return list;
  }, [reposicoes, situacaoFilter, periodoFilter, customFrom, customTo]);

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 flex-wrap">
            <h1 className="text-2xl font-bold text-foreground">Reposições</h1>
            <AdminFilters escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter} regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter} />
          </div>
          <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-2" />Nova Reposição</Button>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="agenda">Agenda</TabsTrigger>
            <TabsTrigger value="lista">Lista</TabsTrigger>
          </TabsList>

          <TabsContent value="agenda" className="mt-4 space-y-4">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w - 1)}>← Anterior</Button>
              <span className="text-sm font-medium">
                {format(weekStart, "dd 'de' MMMM", { locale: ptBR })} — {format(addDays(weekStart, 6), "dd 'de' MMMM yyyy", { locale: ptBR })}
              </span>
              <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w + 1)}>Próxima →</Button>
              {weekOffset !== 0 && <Button variant="ghost" size="sm" onClick={() => setWeekOffset(0)}>Hoje</Button>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
              {weekDays.map(day => {
                const dayStr = format(day, 'yyyy-MM-dd');
                const dayRepos = agendaReposicoes.filter(r => r.data_reposicao === dayStr);
                const isToday = isSameDay(day, now);
                return (
                  <div key={dayStr} className={`border rounded-lg p-2 min-h-[120px] ${isToday ? 'border-primary bg-primary/5' : ''}`}>
                    <p className={`text-xs font-medium mb-1 ${isToday ? 'text-primary' : 'text-muted-foreground'}`}>
                      {format(day, 'EEE dd', { locale: ptBR })}
                    </p>
                    {dayRepos.length === 0 && <p className="text-xs text-muted-foreground">—</p>}
                    {dayRepos.map(r => {
                      const aluno = alunos.find(a => a.id === r.aluno_id);
                      const profId = (r as any).professor_reposicao_id || turmas.find(t => t.id === r.turma_reposicao_id)?.professor_id;
                      const prof = professores.find(p => p.user_id === profId);
                      return (
                        <div key={r.id} className="bg-muted rounded p-1.5 mb-1 text-xs space-y-0.5">
                          <p className="font-medium truncate">{aluno?.nome || 'Aluno'}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {r.step_faltou ? `S${r.step_faltou}` : '—'}
                            {(r as any).horario_reposicao ? ` · ${(r as any).horario_reposicao}` : ''}
                          </p>
                          {prof?.nome && <p className="text-[10px] text-muted-foreground truncate">👤 {prof.nome}</p>}
                          {r.status === 'realizada' ? (
                            <div className="flex items-center gap-1">
                              <Badge variant="default" className="text-[10px]">
                                {(r as any).presente === true ? '✅ Presente' : (r as any).presente === false ? '❌ Faltou' : 'Realizada'}
                              </Badge>
                              <Button size="sm" variant="ghost" className="h-5 text-[10px] px-1" onClick={() => updateReposicao(r.id, { status: 'pendente', presente: null } as any)}>
                                <Undo2 className="h-3 w-3" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex gap-1">
                              <Button size="sm" variant="outline" className="h-5 text-[10px] px-1.5" onClick={() => openPresencaDialog(r.id)}>
                                <Check className="h-3 w-3 mr-0.5" />Presente
                              </Button>
                              <Button size="sm" variant="ghost" className="h-5 text-[10px] px-1.5" onClick={() => setFaltaTarget(r.id)}>
                                <X className="h-3 w-3 mr-0.5" />Faltou
                              </Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="lista" className="mt-4 space-y-4">
            {/* Filtros */}
            <div className="flex flex-wrap items-end gap-3 p-3 border rounded-lg bg-muted/30">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Situação</Label>
                <Select value={situacaoFilter} onValueChange={(v: any) => setSituacaoFilter(v)}>
                  <SelectTrigger className="w-[180px] h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="pendentes">Pendentes</SelectItem>
                    <SelectItem value="agendadas">Agendadas</SelectItem>
                    <SelectItem value="realizadas">Realizadas</SelectItem>
                    <SelectItem value="canceladas">Canceladas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Período</Label>
                <Select value={periodoFilter} onValueChange={(v: any) => setPeriodoFilter(v)}>
                  <SelectTrigger className="w-[180px] h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tudo</SelectItem>
                    <SelectItem value="hoje">Hoje</SelectItem>
                    <SelectItem value="semana">Esta semana</SelectItem>
                    <SelectItem value="mes">Este mês</SelectItem>
                    <SelectItem value="custom">Personalizado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {periodoFilter === 'custom' && (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">De</Label>
                    <Input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="h-9 w-[160px]" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Até</Label>
                    <Input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="h-9 w-[160px]" />
                  </div>
                </>
              )}
              <div className="ml-auto text-xs text-muted-foreground">
                {filteredReposicoes.length} {filteredReposicoes.length === 1 ? 'reposição' : 'reposições'}
              </div>
            </div>

            <div className="grid gap-3">
              {filteredReposicoes.map((r) => {
                const aluno = alunos.find(a => a.id === r.aluno_id);
                const turmaOrig = turmas.find(t => t.id === r.turma_original_id);
                const turmaRepo = turmas.find(t => t.id === r.turma_reposicao_id);
                const isAgendada = r.status === 'pendente' && !!r.data_reposicao;
                const isFaltouPendente = r.status === 'pendente' && (r as any).presente === false;
                return (
                  <Card key={r.id}>
                    <CardContent className="p-4 flex items-center justify-between flex-wrap gap-2">
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{aluno?.nome || 'Aluno'}</p>
                        <p className="text-sm text-muted-foreground">
                          De: {turmaOrig?.nome || '—'} → Para: {turmaRepo?.nome || 'Não definida'}
                        </p>
                        {r.data_falta && (
                          <p className="text-xs text-muted-foreground">❌ Faltou em: {formatDate(r.data_falta)}{r.step_faltou ? ` — Step: S${r.step_faltou}` : ''}</p>
                        )}
                        {r.data_reposicao && <p className="text-xs text-muted-foreground">📅 Reposição: {formatDate(r.data_reposicao)}{(r as any).horario_reposicao ? ` às ${(r as any).horario_reposicao}` : ''}</p>}
                        {r.motivo && <p className="text-xs text-muted-foreground">💬 {r.motivo}</p>}
                        {(r as any).observacoes && (
                          <p className="text-xs text-muted-foreground flex items-start gap-1">
                            <StickyNote className="h-3 w-3 mt-0.5 shrink-0" />
                            <span>{(r as any).observacoes}</span>
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {isFaltouPendente ? (
                          <Badge variant="outline" className="border-red-400 text-red-600 dark:text-red-400">
                            Faltou — pendente reagendamento
                          </Badge>
                        ) : (
                          <Badge variant={statusColor(r.status) as any}>{r.status}</Badge>
                        )}
                        {(() => {
                          const tipo = r.tipo_cobranca || 'gratuita';
                          if (tipo === 'gratuita') return <Badge variant="outline">Gratuita</Badge>;
                          if (tipo === 'justificada') return <Badge variant="outline" className="border-blue-400 text-blue-600 dark:text-blue-400">Justificada</Badge>;
                          const rec = r.receita_id ? (receitasMap as any)[r.receita_id] : null;
                          const valorTxt = `R$ ${Number(r.valor || rec?.valor || 0).toFixed(2)}`;
                          const venc = r.data_vencimento || rec?.data_vencimento;
                          const vencTxt = venc ? format(new Date(venc + 'T12:00:00'), 'dd/MM') : '';
                          let cls = 'border-amber-400 text-amber-700 dark:text-amber-400';
                          let label = `Paga ${valorTxt}${vencTxt ? ` — Vence ${vencTxt}` : ''}`;
                          if (rec?.cancelado) {
                            cls = 'border-muted text-muted-foreground line-through';
                          } else if (rec?.pago) {
                            cls = 'border-emerald-500 text-emerald-700 dark:text-emerald-400';
                            label = `Paga ${valorTxt} ✓`;
                          } else if (venc && new Date(venc) < new Date(new Date().toISOString().split('T')[0])) {
                            cls = 'border-red-500 text-red-600 dark:text-red-400';
                            label = `Paga ${valorTxt} — Vencida ${vencTxt}`;
                          }
                          return <Badge variant="outline" className={cls}>{label}</Badge>;
                        })()}
                        {r.status === 'pendente' && (
                          <>
                            {isAgendada ? (
                              <>
                                <Button size="sm" variant="outline" onClick={() => openScheduleDialog(r, true)}>
                                  <Pencil className="h-3.5 w-3.5 mr-1" />Editar
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => openPresencaDialog(r.id)}>
                                  <Check className="h-3.5 w-3.5 mr-1" />Presente
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setFaltaTarget(r.id)}>
                                  <X className="h-3.5 w-3.5 mr-1" />Faltou
                                </Button>
                              </>
                            ) : (
                              <Button size="sm" variant="outline" onClick={() => openScheduleDialog(r, false)}>
                                <CalendarPlus className="h-3.5 w-3.5 mr-1" />Agendar
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => updateReposicao(r.id, { status: 'cancelada' } as any)}>Cancelar</Button>
                          </>
                        )}
                        {r.status === 'realizada' && (
                          <Button size="sm" variant="ghost" onClick={() => updateReposicao(r.id, { status: 'pendente', presente: null } as any)}>
                            <Undo2 className="h-3.5 w-3.5 mr-1" />Desfazer
                          </Button>
                        )}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir reposição?</AlertDialogTitle>
                              <AlertDialogDescription>Essa ação não pode ser desfeita.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteReposicao(r.id)}>Excluir</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
              {filteredReposicoes.length === 0 && <p className="text-center text-muted-foreground py-8">Nenhuma reposição encontrada com os filtros atuais.</p>}
            </div>
          </TabsContent>
        </Tabs>

        {/* Create dialog */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Reposição</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <Select value={form.aluno_id} onValueChange={(v) => setForm({ ...form, aluno_id: v })}>
                <SelectTrigger><SelectValue placeholder="Aluno" /></SelectTrigger>
                <SelectContent>{alunos.filter(a => a.status === 'ativo').map(a => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={form.turma_original_id} onValueChange={(v) => setForm({ ...form, turma_original_id: v })}>
                <SelectTrigger><SelectValue placeholder="Turma original" /></SelectTrigger>
                <SelectContent>{turmas.map(t => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={form.turma_reposicao_id} onValueChange={(v) => setForm({ ...form, turma_reposicao_id: v })}>
                <SelectTrigger><SelectValue placeholder="Turma de reposição (opcional)" /></SelectTrigger>
                <SelectContent>{turmas.map(t => <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>)}</SelectContent>
              </Select>
              <Input type="date" value={form.data_reposicao} onChange={(e) => setForm({ ...form, data_reposicao: e.target.value })} />
              <Textarea placeholder="Motivo" value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} />

              <div className="border rounded-lg p-3 space-y-3 bg-muted/30">
                <p className="text-sm font-medium text-foreground">Cobrança</p>
                <RadioGroup value={form.tipo_cobranca} onValueChange={(v: any) => setForm({ ...form, tipo_cobranca: v })} className="flex gap-4 flex-wrap">
                  <div className="flex items-center gap-2"><RadioGroupItem id="cob-grat" value="gratuita" /><Label htmlFor="cob-grat" className="cursor-pointer">Gratuita</Label></div>
                  <div className="flex items-center gap-2"><RadioGroupItem id="cob-just" value="justificada" /><Label htmlFor="cob-just" className="cursor-pointer">Justificada</Label></div>
                  <div className="flex items-center gap-2"><RadioGroupItem id="cob-paga" value="paga" /><Label htmlFor="cob-paga" className="cursor-pointer">Valor</Label></div>
                </RadioGroup>
                {form.tipo_cobranca === 'paga' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">Valor (R$)</Label>
                      <Input type="number" step="0.01" min="0" placeholder="0,00" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Vencimento</Label>
                      <Input type="date" value={form.data_vencimento} onChange={(e) => setForm({ ...form, data_vencimento: e.target.value })} />
                    </div>
                  </div>
                )}
                {form.aluno_id && (() => {
                  const { livroId, livroNome } = getLivroAtualAluno(form.aluno_id);
                  if (!livroId) return <p className="text-xs text-muted-foreground">📚 Livro atual não identificado</p>;
                  const usadas = countGratuitasUsadas(form.aluno_id, livroId);
                  return (
                    <p className={`text-xs ${usadas >= 3 ? 'text-amber-600 dark:text-amber-400 font-medium' : 'text-muted-foreground'}`}>
                      📊 Gratuitas usadas no livro {livroNome || '—'}: <strong>{usadas}</strong>
                    </p>
                  );
                })()}
              </div>

              <Button className="w-full" onClick={handleCreate}>Registrar</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Schedule / Edit dialog */}
        <Dialog open={!!showSchedule} onOpenChange={(o) => { if (!o) { setShowSchedule(null); setIsEditingSchedule(false); } }}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{isEditingSchedule ? 'Editar Agendamento' : 'Agendar Reposição'}</DialogTitle></DialogHeader>
            {schedulingReposicao && (
              <div className="space-y-4">
                <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    {alunos.find(a => a.id === schedulingReposicao.aluno_id)?.nome || 'Aluno'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Turma: {turmas.find(t => t.id === schedulingReposicao.turma_original_id)?.nome || '—'}
                    {schedulingReposicao.step_faltou ? ` — Step: S${schedulingReposicao.step_faltou}` : ''}
                  </p>
                  {schedulingReposicao.data_falta && (
                    <p className="text-xs text-muted-foreground">❌ Faltou em: {formatDate(schedulingReposicao.data_falta)}</p>
                  )}
                </div>

                {compatibleSlots.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-foreground">Turmas compatíveis</p>
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {compatibleSlots.map((slot) => (
                        <button
                          key={slot.turma.id}
                          type="button"
                          onClick={() => selectCompatibleSlot(slot)}
                          className={`w-full text-left p-2 rounded-md border text-sm transition-colors ${
                            scheduleForm.turma_reposicao_id === slot.turma.id
                              ? 'border-primary bg-primary/10'
                              : 'border-border hover:bg-muted/50'
                          }`}
                        >
                          <p className="font-medium text-foreground">{slot.label}</p>
                          {slot.aulaDate && (
                            <p className="text-xs text-muted-foreground">📅 Aula S{schedulingReposicao.step_faltou} em {formatDate(slot.aulaDate)}</p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {compatibleSlots.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-2">Nenhuma turma compatível encontrada com esse step agendado.</p>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Data</label>
                    <Input type="date" value={scheduleForm.data_reposicao} onChange={(e) => setScheduleForm({ ...scheduleForm, data_reposicao: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Horário</label>
                    <Input type="time" value={scheduleForm.horario_reposicao} onChange={(e) => setScheduleForm({ ...scheduleForm, horario_reposicao: e.target.value })} />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground">Professor</label>
                  <Select value={scheduleForm.professor_reposicao_id} onValueChange={(v) => setScheduleForm({ ...scheduleForm, professor_reposicao_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Professor" /></SelectTrigger>
                    <SelectContent>
                      {professores.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                <div className="border rounded-lg p-3 space-y-3 bg-muted/30">
                  <p className="text-sm font-medium text-foreground">Cobrança</p>
                  <RadioGroup value={scheduleForm.tipo_cobranca} onValueChange={(v: any) => setScheduleForm({ ...scheduleForm, tipo_cobranca: v })} className="flex gap-4 flex-wrap">
                    <div className="flex items-center gap-2"><RadioGroupItem id="sch-cob-grat" value="gratuita" /><Label htmlFor="sch-cob-grat" className="cursor-pointer">Gratuita</Label></div>
                    <div className="flex items-center gap-2"><RadioGroupItem id="sch-cob-just" value="justificada" /><Label htmlFor="sch-cob-just" className="cursor-pointer">Justificada</Label></div>
                    <div className="flex items-center gap-2"><RadioGroupItem id="sch-cob-paga" value="paga" /><Label htmlFor="sch-cob-paga" className="cursor-pointer">Valor</Label></div>
                  </RadioGroup>
                  {scheduleForm.tipo_cobranca === 'paga' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs text-muted-foreground">Valor (R$)</Label>
                        <Input type="number" step="0.01" min="0" placeholder="0,00" value={scheduleForm.valor} onChange={(e) => setScheduleForm({ ...scheduleForm, valor: e.target.value })} />
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Vencimento</Label>
                        <Input type="date" value={scheduleForm.data_vencimento} onChange={(e) => setScheduleForm({ ...scheduleForm, data_vencimento: e.target.value })} />
                      </div>
                    </div>
                  )}
                  {schedulingReposicao && (() => {
                    const { livroId, livroNome } = getLivroAtualAluno(schedulingReposicao.aluno_id);
                    if (!livroId) return <p className="text-xs text-muted-foreground">📚 Livro atual não identificado</p>;
                    const usadas = countGratuitasUsadas(schedulingReposicao.aluno_id, livroId);
                    return (
                      <p className={`text-xs ${usadas >= 3 ? 'text-amber-600 dark:text-amber-400 font-medium' : 'text-muted-foreground'}`}>
                        📊 Gratuitas usadas no livro {livroNome || '—'}: <strong>{usadas}</strong>
                      </p>
                    );
                  })()}
                </div>

                <Button className="w-full" onClick={handleSchedule} disabled={!scheduleForm.data_reposicao}>
                  {isEditingSchedule ? 'Salvar Alterações' : 'Confirmar Agendamento'}
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Marcar Presença dialog */}
        <Dialog open={!!presencaTarget} onOpenChange={(o) => { if (!o) { setPresencaTarget(null); setPresencaObs(''); } }}>
          <DialogContent>
            <DialogHeader><DialogTitle>Marcar Presença</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Registre as observações da aula de reposição (opcional).</p>
              <div>
                <Label className="text-xs text-muted-foreground">Observações da aula</Label>
                <Textarea
                  placeholder="Ex: aluno revisou conteúdo, dificuldades em listening..."
                  value={presencaObs}
                  onChange={(e) => setPresencaObs(e.target.value)}
                  rows={4}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => { setPresencaTarget(null); setPresencaObs(''); }}>Cancelar</Button>
              <Button onClick={confirmPresenca}>Confirmar Presença</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Marcar Falta dialog */}
        <Dialog open={!!faltaTarget} onOpenChange={(o) => { if (!o) setFaltaTarget(null); }}>
          <DialogContent>
            <DialogHeader><DialogTitle>Aluno faltou</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground">
              O aluno faltou nesta reposição. Você pode apenas registrar a falta (volta para pendente) ou já reagendar para um novo horário.
            </p>
            <DialogFooter className="gap-2">
              <Button variant="ghost" onClick={() => setFaltaTarget(null)}>Cancelar</Button>
              <Button variant="outline" onClick={handleFaltaOnly}>Apenas registrar falta</Button>
              <Button onClick={handleFaltaReagendar}>Reagendar agora</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PedagogicoLayout>
  );
}
