import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useMemo, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { format } from 'date-fns';
import { Search, Eye, Play, CheckCircle, Loader2, MessageSquare, ChevronDown, Link2, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { formatTurmaLabel } from '@/lib/turmaLabelHelper';
import { cn } from '@/lib/utils';

type Departamento = 'pedagogico' | 'administrativo' | 'financeiro';

interface FeedbackUnificado {
  id: string;
  origem: 'pedagogico' | 'administrativo' | 'aula';
  departamento: Departamento;
  aluno_id: string;
  professor_id: string | null;
  criado_por: string | null;
  descricao: string;
  data_ocorrencia: string;
  status: string;
  detalhes_resolucao: string | null;
  escola_id: string;
  created_at: string;
  turma_id: string | null;
  step_aula: number | null;
  real_id: string;
}

const statusConfig: Record<string, { label: string; color: string }> = {
  novo: { label: 'Novo', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' },
  pendente: { label: 'Pendente', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' },
  lido: { label: 'Lido', color: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400' },
  em_andamento: { label: 'Em andamento', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' },
  resolvido: { label: 'Resolvido', color: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' },
};

const departamentoLabel: Record<Departamento, string> = {
  pedagogico: 'Pedagógico',
  administrativo: 'Administrativo',
  financeiro: 'Financeiro',
};

const departamentoColor: Record<Departamento, string> = {
  pedagogico: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  administrativo: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300',
  financeiro: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300',
};

export default function FeedbacksAlunos() {
  const { user, escolaIds, isAdmin, isFranqueado, isAdm, isCoordenadorPedagogico, isProfessor } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [professorFilter, setProfessorFilter] = useState('all');
  const [departamentoFilter, setDepartamentoFilter] = useState<'all' | Departamento>('all');
  const [turmaFilter, setTurmaFilter] = useState('all');
  const [resolveDialogFb, setResolveDialogFb] = useState<FeedbackUnificado | null>(null);
  const [detalhesResolucao, setDetalhesResolucao] = useState('');
  const [updating, setUpdating] = useState(false);
  const [stepDialogFb, setStepDialogFb] = useState<FeedbackUnificado | null>(null);
  const [stepDialogValue, setStepDialogValue] = useState<string>('none');
  const [savingStep, setSavingStep] = useState(false);

  // Lançar Feedback dialog state
  const [novoDialogOpen, setNovoDialogOpen] = useState(false);
  const [novoTurmaId, setNovoTurmaId] = useState<string>('');
  const [novoAlunoId, setNovoAlunoId] = useState<string>('');
  const [novoStep, setNovoStep] = useState<string>('none');
  const [novoData, setNovoData] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [novoDescricao, setNovoDescricao] = useState<string>('');
  const [savingNovo, setSavingNovo] = useState(false);

  const isProfessorOnly = isProfessor && !isCoordenadorPedagogico && !isAdmin && !isFranqueado && !isAdm;
  const canManage = !isProfessorOnly;

  // Pedagogico feedbacks
  const { data: pedagogicos = [], isLoading: loadingPed } = useQuery({
    queryKey: ['feedback-pedagogico', escolaIds, isAdmin, isProfessorOnly, user?.id],
    queryFn: async () => {
      let query = supabase.from('feedback_pedagogico').select('*').order('created_at', { ascending: false });
      if (isProfessorOnly) {
        query = query.eq('professor_id', user!.id);
      } else if (!isAdmin && escolaIds.length > 0) {
        query = query.in('escola_id', escolaIds);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Administrativo feedbacks - hide for professors
  const { data: administrativos = [], isLoading: loadingAdm } = useQuery({
    queryKey: ['feedback-administrativo', escolaIds, isAdmin, isProfessorOnly],
    queryFn: async () => {
      if (isProfessorOnly) return [];
      let query = supabase.from('feedback_administrativo').select('*').order('created_at', { ascending: false });
      if (!isAdmin && escolaIds.length > 0) query = query.in('escola_id', escolaIds);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });

  // Turmas da unidade (carregada também abaixo, mas precisamos dos IDs aqui para a query de aula)
  const { data: turmasUnidade = [] } = useQuery({
    queryKey: ['turmas-ids-for-aula-feedbacks', escolaIds, isAdmin],
    queryFn: async () => {
      let q = supabase.from('turmas').select('id, escola_id');
      if (!isAdmin && escolaIds.length > 0) q = q.in('escola_id', escolaIds);
      const { data } = await q;
      return data || [];
    },
  });

  // Feedbacks da chamada (turma_aula_feedback)
  const { data: aulaFeedbacksRaw = [], isLoading: loadingAula } = useQuery({
    queryKey: ['feedback-aula', escolaIds, isAdmin, isProfessorOnly, user?.id, turmasUnidade.length],
    queryFn: async () => {
      let query = supabase
        .from('turma_aula_feedback')
        .select('id, aluno_id, turma_id, aula_numero, feedback, nota, created_by, created_at')
        .order('created_at', { ascending: false });
      if (isProfessorOnly) {
        query = query.eq('created_by', user!.id);
      } else if (!isAdmin) {
        const ids = turmasUnidade.map((t: any) => t.id);
        if (ids.length === 0) return [];
        query = query.in('turma_id', ids);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: isAdmin || isProfessorOnly || turmasUnidade.length > 0,
  });

  // turma_aulas para resolver data real
  const { data: turmaAulasLookup = [] } = useQuery({
    queryKey: ['turma-aulas-for-feedbacks', turmasUnidade.length],
    queryFn: async () => {
      const ids = turmasUnidade.map((t: any) => t.id);
      if (ids.length === 0) return [];
      const { data } = await supabase
        .from('turma_aulas')
        .select('turma_id, step_numero, data_prevista, data_realizada')
        .in('turma_id', ids);
      return data || [];
    },
    enabled: turmasUnidade.length > 0,
  });

  const isLoading = loadingPed || loadingAdm || loadingAula;

  // Alunos
  const { data: todosAlunos = [] } = useQuery({
    queryKey: ['alunos-busca-feedbacks', escolaIds, isAdmin],
    queryFn: async () => {
      let q = supabase.from('alunos').select('id, nome');
      if (!isAdmin && escolaIds.length > 0) q = q.in('escola_id', escolaIds);
      const { data } = await q;
      return data || [];
    },
  });

  // Professores para filtro
  const { data: professors = [] } = useQuery({
    queryKey: ['professors-for-feedbacks', escolaIds],
    queryFn: async () => {
      if (escolaIds.length === 0 && !isAdmin) return [];
      const ids = isAdmin ? [] : escolaIds;
      if (ids.length > 0) {
        const { data } = await supabase.rpc('get_professors_by_escolas', { _escola_ids: ids });
        return data || [];
      }
      const { data } = await supabase.from('profiles').select('user_id, nome');
      return data || [];
    },
    enabled: canManage,
  });

  // Turmas para agrupamento
  const { data: turmas = [] } = useQuery({
    queryKey: ['turmas-for-feedbacks', escolaIds, isAdmin],
    queryFn: async () => {
      let q = supabase.from('turmas').select('id, nome, dias_semana, horario, professor_id, livro_id, escola_id, ped_livros(total_aulas)');
      if (!isAdmin && escolaIds.length > 0) q = q.in('escola_id', escolaIds);
      const { data } = await q;
      return data || [];
    },
  });

  // Livros para labels
  const { data: livros = [] } = useQuery({
    queryKey: ['livros-for-feedbacks'],
    queryFn: async () => {
      const { data } = await supabase.from('ped_livros').select('id, nome');
      return data || [];
    },
  });

  // turma_alunos para inferir turma_id de feedbacks antigos
  const { data: turmaAlunos = [] } = useQuery({
    queryKey: ['turma-alunos-for-feedbacks', escolaIds, isAdmin],
    queryFn: async () => {
      let q = supabase.from('turma_alunos').select('aluno_id, turma_id, status');
      // No direct escola_id filter on turma_alunos, but turmas are already scoped
      const { data } = await q;
      return data || [];
    },
  });

  const turmaIdsByAluno = useMemo(() => {
    const map: Record<string, string[]> = {};
    turmaAlunos.forEach((ta: any) => {
      if (!map[ta.aluno_id]) map[ta.aluno_id] = [];
      map[ta.aluno_id].push(ta.turma_id);
    });
    return map;
  }, [turmaAlunos]);

  const turmaIdsSet = useMemo(() => new Set(turmas.map((t: any) => t.id)), [turmas]);

  const getAlunoNome = (id: string) => todosAlunos.find((a: any) => a.id === id)?.nome || 'Aluno';
  const getProfessorNome = (id: string | null) =>
    id ? professors.find((p: any) => p.user_id === id)?.nome || 'Professor' : '—';

  // Resolve turma_id: use feedback's turma_id, or infer from turma_alunos
  const resolveTurmaId = (fb: { turma_id?: string | null; aluno_id: string }) => {
    if (fb.turma_id && turmaIdsSet.has(fb.turma_id)) return fb.turma_id;
    const candidates = turmaIdsByAluno[fb.aluno_id] || [];
    const match = candidates.find(id => turmaIdsSet.has(id));
    return match || null;
  };

  // Unifica os dois feeds
  const feedbacks: FeedbackUnificado[] = useMemo(() => {
    const ped: FeedbackUnificado[] = (pedagogicos || []).map((f: any) => ({
      id: `ped-${f.id}`,
      real_id: f.id,
      origem: 'pedagogico',
      departamento: 'pedagogico',
      aluno_id: f.aluno_id,
      professor_id: f.professor_id,
      criado_por: null,
      descricao: f.descricao,
      data_ocorrencia: f.data_ocorrencia,
      status: f.status,
      detalhes_resolucao: f.detalhes_resolucao,
      escola_id: f.escola_id,
      created_at: f.created_at,
      turma_id: resolveTurmaId({ turma_id: f.turma_id, aluno_id: f.aluno_id }),
      step_aula: f.step_aula ?? null,
    }));
    const adm: FeedbackUnificado[] = (administrativos || []).map((f: any) => ({
      id: `adm-${f.id}`,
      real_id: f.id,
      origem: 'administrativo',
      departamento: (f.categoria === 'financeiro' ? 'financeiro' : 'administrativo') as Departamento,
      aluno_id: f.aluno_id,
      professor_id: null,
      criado_por: f.criado_por,
      descricao: f.descricao,
      data_ocorrencia: f.data_ocorrencia || f.created_at?.slice(0, 10),
      status: f.status,
      detalhes_resolucao: f.detalhes_resolucao,
      escola_id: f.escola_id,
      created_at: f.created_at,
      turma_id: resolveTurmaId({ aluno_id: f.aluno_id }),
      step_aula: null,
    }));
    const aulaLookup = new Map<string, { data_prevista: string | null; data_realizada: string | null; escola_id?: string }>();
    turmaAulasLookup.forEach((a: any) => {
      aulaLookup.set(`${a.turma_id}-${a.step_numero}`, a);
    });
    const escolaByTurma = new Map<string, string>();
    turmasUnidade.forEach((t: any) => escolaByTurma.set(t.id, t.escola_id));

    const aulaFb: FeedbackUnificado[] = (aulaFeedbacksRaw || []).map((f: any) => {
      const match = aulaLookup.get(`${f.turma_id}-${f.aula_numero}`);
      const dataReal = match?.data_realizada || match?.data_prevista || (f.created_at?.slice(0, 10));
      const descPrefix = f.nota != null ? `Nota ${f.nota}/10 — ` : '';
      return {
        id: `aula-${f.id}`,
        real_id: f.id,
        origem: 'aula',
        departamento: 'pedagogico',
        aluno_id: f.aluno_id,
        professor_id: f.created_by,
        criado_por: f.created_by,
        descricao: `${descPrefix}${f.feedback || ''}`.trim() || '(sem descrição)',
        data_ocorrencia: dataReal,
        status: 'novo',
        detalhes_resolucao: null,
        escola_id: escolaByTurma.get(f.turma_id) || '',
        created_at: f.created_at,
        turma_id: f.turma_id && turmaIdsSet.has(f.turma_id) ? f.turma_id : null,
        step_aula: f.aula_numero ?? null,
      };
    });
    return [...ped, ...adm, ...aulaFb].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }, [pedagogicos, administrativos, aulaFeedbacksRaw, turmaAulasLookup, turmasUnidade, turmaIdsSet, turmaIdsByAluno]);

  const filtered = useMemo(() => {
    return feedbacks.filter((fb) => {
      if (departamentoFilter !== 'all' && fb.departamento !== departamentoFilter) return false;
      if (professorFilter !== 'all' && fb.professor_id !== professorFilter) return false;
      if (turmaFilter !== 'all') {
        if (turmaFilter === '__none__') {
          if (fb.turma_id) return false;
        } else {
          if (fb.turma_id !== turmaFilter) return false;
        }
      }
      if (search) {
        const s = search.toLowerCase();
        const alunoNome = getAlunoNome(fb.aluno_id).toLowerCase();
        if (!alunoNome.includes(s) && !fb.descricao.toLowerCase().includes(s)) return false;
      }
      return true;
    });
  }, [feedbacks, professorFilter, search, departamentoFilter, turmaFilter, todosAlunos]);

  const pendentes = filtered.filter((f) => f.status !== 'resolvido');
  const resolvidos = filtered.filter((f) => f.status === 'resolvido');

  // Turmas que aparecem nos feedbacks (para o filtro)
  const turmasComFeedbacks = useMemo(() => {
    const ids = new Set(feedbacks.map(f => f.turma_id).filter(Boolean) as string[]);
    return turmas.filter((t: any) => ids.has(t.id));
  }, [feedbacks, turmas]);

  // Reset turma filter when turmas change
  useEffect(() => {
    if (turmaFilter !== 'all' && turmaFilter !== '__none__' && !turmasComFeedbacks.some((t: any) => t.id === turmaFilter)) {
      setTurmaFilter('all');
    }
  }, [turmasComFeedbacks, turmaFilter]);

  // Group feedbacks by turma
  const groupByTurma = (items: FeedbackUnificado[]) => {
    const groups: Record<string, FeedbackUnificado[]> = {};
    items.forEach(fb => {
      const key = fb.turma_id || '__none__';
      if (!groups[key]) groups[key] = [];
      groups[key].push(fb);
    });
    // Sort each group by data_ocorrencia
    Object.values(groups).forEach(g => g.sort((a, b) => (a.data_ocorrencia < b.data_ocorrencia ? 1 : -1)));
    // Order: turmas with feedbacks first, then __none__
    const orderedKeys = Object.keys(groups).filter(k => k !== '__none__').sort();
    if (groups['__none__']) orderedKeys.push('__none__');
    return orderedKeys.map(key => ({ turmaId: key, items: groups[key] }));
  };

  const getTurmaLabel = (turmaId: string) => {
    if (turmaId === '__none__') return 'Sem turma definida';
    const turma = turmas.find((t: any) => t.id === turmaId);
    if (!turma) return 'Turma desconhecida';
    return formatTurmaLabel(turma as any, livros as any, professors as any);
  };

  const updateStatus = async (fb: FeedbackUnificado, newStatus: string, detalhes?: string) => {
    setUpdating(true);
    try {
      const updates: any = { status: newStatus };
      if (newStatus === 'lido' && fb.status === 'novo') {
        updates.lido_por = user?.id;
        updates.lido_at = new Date().toISOString();
      }
      if (newStatus === 'resolvido') {
        updates.resolvido_por = user?.id;
        updates.resolvido_at = new Date().toISOString();
        if (detalhes) updates.detalhes_resolucao = detalhes;
      }
      const tabela = fb.origem === 'pedagogico' ? 'feedback_pedagogico' : 'feedback_administrativo';
      const realId = fb.id.replace(/^(ped|adm)-/, '');
      const { error } = await supabase.from(tabela).update(updates).eq('id', realId);
      if (error) throw error;
      toast.success(`Status atualizado para "${statusConfig[newStatus]?.label || newStatus}"`);
      queryClient.invalidateQueries({ queryKey: ['feedback-pedagogico'] });
      queryClient.invalidateQueries({ queryKey: ['feedback-administrativo'] });
    } catch (err: any) {
      toast.error('Erro: ' + err.message);
    } finally {
      setUpdating(false);
      setResolveDialogFb(null);
      setDetalhesResolucao('');
    }
  };

  const openStepDialog = (fb: FeedbackUnificado) => {
    setStepDialogFb(fb);
    setStepDialogValue(fb.step_aula ? String(fb.step_aula) : 'none');
  };

  const saveStep = async () => {
    if (!stepDialogFb) return;
    setSavingStep(true);
    try {
      const newStep = stepDialogValue === 'none' ? null : parseInt(stepDialogValue, 10);
      const { error } = await supabase
        .from('feedback_pedagogico')
        .update({ step_aula: newStep })
        .eq('id', stepDialogFb.real_id);
      if (error) throw error;
      toast.success(newStep ? `Vinculado ao Step ${newStep}` : 'Step removido');
      queryClient.invalidateQueries({ queryKey: ['feedback-pedagogico'] });
      setStepDialogFb(null);
    } catch (err: any) {
      toast.error('Erro: ' + err.message);
    } finally {
      setSavingStep(false);
    }
  };

  // Max steps for current dialog (based on resolved turma's livro)
  const stepDialogMaxSteps = useMemo(() => {
    if (!stepDialogFb?.turma_id) return 22;
    const t: any = turmas.find((x: any) => x.id === stepDialogFb.turma_id);
    return t?.ped_livros?.total_aulas || 22;
  }, [stepDialogFb, turmas]);

  // Turmas disponíveis para lançar feedback
  const turmasParaLancar = useMemo(() => {
    if (isProfessorOnly) return turmas.filter((t: any) => t.professor_id === user?.id);
    return turmas;
  }, [turmas, isProfessorOnly, user?.id]);

  // Alunos ativos da turma selecionada no diálogo
  const alunosDaTurmaSelecionada = useMemo(() => {
    if (!novoTurmaId) return [];
    const alunoIds = turmaAlunos
      .filter((ta: any) => ta.turma_id === novoTurmaId && ta.status === 'ativo')
      .map((ta: any) => ta.aluno_id);
    return todosAlunos
      .filter((a: any) => alunoIds.includes(a.id))
      .sort((a: any, b: any) => a.nome.localeCompare(b.nome));
  }, [novoTurmaId, turmaAlunos, todosAlunos]);

  // Max steps da turma selecionada
  const novoMaxSteps = useMemo(() => {
    if (!novoTurmaId) return 22;
    const t: any = turmas.find((x: any) => x.id === novoTurmaId);
    return t?.ped_livros?.total_aulas || 22;
  }, [novoTurmaId, turmas]);

  const novoCanSubmit =
    !!novoTurmaId &&
    !!novoAlunoId &&
    !!novoData &&
    novoDescricao.trim().length >= 3 &&
    !savingNovo;

  const lancarFeedback = async () => {
    if (!user || !novoCanSubmit) return;
    const turma: any = turmas.find((t: any) => t.id === novoTurmaId);
    if (!turma?.escola_id) {
      toast.error('Turma sem escola vinculada');
      return;
    }
    setSavingNovo(true);
    try {
      const { error } = await supabase.from('feedback_pedagogico').insert({
        escola_id: turma.escola_id,
        aluno_id: novoAlunoId,
        professor_id: user.id,
        descricao: novoDescricao.trim(),
        data_ocorrencia: novoData,
        turma_id: novoTurmaId,
        step_aula: novoStep === 'none' ? null : parseInt(novoStep, 10),
        status: 'novo',
      });
      if (error) throw error;
      toast.success('Feedback registrado');
      queryClient.invalidateQueries({ queryKey: ['feedback-pedagogico'] });
      setNovoDialogOpen(false);
      setNovoTurmaId('');
      setNovoAlunoId('');
      setNovoStep('none');
      setNovoDescricao('');
    } catch (err: any) {
      toast.error('Erro: ' + err.message);
    } finally {
      setSavingNovo(false);
    }
  };

  const FeedbackCard = ({ fb }: { fb: FeedbackUnificado }) => {
    // Pode editar step: autor (professor) do próprio feedback ou coordenação
    const canEditStep = fb.origem === 'pedagogico' && (
      canManage || (isProfessor && fb.professor_id === user?.id)
    );
    return (
    <Card>
      <CardContent className="pt-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold text-foreground">{getAlunoNome(fb.aluno_id)}</p>
              <Badge className={departamentoColor[fb.departamento]} variant="secondary">
                {departamentoLabel[fb.departamento]}
              </Badge>
              {fb.origem === 'pedagogico' && fb.step_aula != null && (
                <Badge
                  variant="secondary"
                  className={cn(
                    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
                    canEditStep && "cursor-pointer hover:opacity-80"
                  )}
                  onClick={canEditStep ? () => openStepDialog(fb) : undefined}
                >
                  Step {fb.step_aula}
                  {canEditStep && <Pencil className="h-3 w-3 ml-1 inline" />}
                </Badge>
              )}
              {fb.origem === 'pedagogico' && fb.step_aula == null && canEditStep && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs gap-1"
                  onClick={() => openStepDialog(fb)}
                >
                  <Link2 className="h-3 w-3" /> Vincular step
                </Button>
              )}
              {fb.origem === 'aula' && (
                <Badge variant="secondary" className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300">
                  Aula{fb.step_aula != null ? ` · Step ${fb.step_aula}` : ''}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {fb.origem === 'pedagogico' && (
                <>Professor: {getProfessorNome(fb.professor_id)} · </>
              )}
              {format(new Date((fb.data_ocorrencia || '').slice(0, 10) + 'T00:00:00'), 'dd/MM/yyyy')}
            </p>
          </div>
          <Badge className={statusConfig[fb.status]?.color || ''}>
            {statusConfig[fb.status]?.label || fb.status}
          </Badge>
        </div>
        <p className="text-sm text-foreground/80">{fb.descricao}</p>
        {fb.detalhes_resolucao && (
          <div className="p-2 rounded-lg bg-green-50/50 dark:bg-green-900/10 border border-green-200/30">
            <p className="text-xs font-medium text-green-800 dark:text-green-400">Resolução:</p>
            <p className="text-xs text-muted-foreground">{fb.detalhes_resolucao}</p>
          </div>
        )}
        {fb.status !== 'resolvido' && canManage && fb.origem !== 'aula' && (
          <div className="flex items-center gap-2 pt-1">
            {fb.status === 'novo' && fb.origem === 'pedagogico' && (
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => updateStatus(fb, 'lido')} disabled={updating}>
                <Eye className="h-3.5 w-3.5" /> Marcar como Lido
              </Button>
            )}
            {(fb.status === 'novo' || fb.status === 'lido') && fb.origem === 'pedagogico' && (
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => updateStatus(fb, 'em_andamento')} disabled={updating}>
                <Play className="h-3.5 w-3.5" /> Em Andamento
              </Button>
            )}
            <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setResolveDialogFb(fb); setDetalhesResolucao(''); }} disabled={updating}>
              <CheckCircle className="h-3.5 w-3.5" /> Resolver
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
    );
  };

  const TurmaGroupList = ({ items }: { items: FeedbackUnificado[] }) => {
    const groups = groupByTurma(items);
    if (groups.length === 0) {
      return <p className="text-sm text-muted-foreground text-center py-8">Nenhum feedback encontrado</p>;
    }
    return (
      <div className="space-y-3">
        {groups.map(({ turmaId, items: groupItems }) => (
          <Collapsible key={turmaId} defaultOpen>
            <CollapsibleTrigger className="flex items-center gap-2 w-full text-left p-3 rounded-lg bg-muted/50 hover:bg-muted/70 transition-colors group">
              <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-data-[state=closed]:-rotate-90" />
              <span className="text-sm font-semibold text-foreground flex-1">{getTurmaLabel(turmaId)}</span>
              <Badge variant="secondary" className="text-xs">{groupItems.length}</Badge>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 mt-2 pl-2">
              {groupItems.map(fb => <FeedbackCard key={fb.id} fb={fb} />)}
            </CollapsibleContent>
          </Collapsible>
        ))}
      </div>
    );
  };

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <MessageSquare className="h-6 w-6" /> Feedbacks de Alunos
          </h1>
          <div className="flex items-center gap-3 flex-wrap">
            {(isProfessor || isCoordenadorPedagogico || isAdmin || isFranqueado || isAdm) && (
              <Button
                onClick={() => {
                  setNovoTurmaId('');
                  setNovoAlunoId('');
                  setNovoStep('none');
                  setNovoData(format(new Date(), 'yyyy-MM-dd'));
                  setNovoDescricao('');
                  setNovoDialogOpen(true);
                }}
                className="gap-2"
              >
                <Plus className="h-4 w-4" /> Lançar Feedback
              </Button>
            )}
            <p className="text-xs text-muted-foreground">
              Apenas observações. Para abrir solicitações use{' '}
              <a href="/chamados" className="text-primary hover:underline">Chamados</a>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Buscar por aluno ou descrição..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          {!isProfessorOnly && (
            <Select value={departamentoFilter} onValueChange={(v) => setDepartamentoFilter(v as any)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Departamento" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os departamentos</SelectItem>
                <SelectItem value="pedagogico">Pedagógico</SelectItem>
                <SelectItem value="administrativo">Administrativo</SelectItem>
                <SelectItem value="financeiro">Financeiro</SelectItem>
              </SelectContent>
            </Select>
          )}
          {canManage && (
            <Select value={professorFilter} onValueChange={setProfessorFilter}>
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Filtrar por professor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os professores</SelectItem>
                {professors.map((p: any) => (
                  <SelectItem key={p.user_id} value={p.user_id}>{p.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={turmaFilter} onValueChange={setTurmaFilter}>
            <SelectTrigger className="w-[260px]">
              <SelectValue placeholder="Filtrar por turma" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as turmas</SelectItem>
              {turmasComFeedbacks.map((t: any) => (
                <SelectItem key={t.id} value={t.id}>
                  {formatTurmaLabel(t, livros as any, professors as any)}
                </SelectItem>
              ))}
              <SelectItem value="__none__">Sem turma definida</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <Tabs defaultValue="pendentes">
            <TabsList>
              <TabsTrigger value="pendentes">Pendentes ({pendentes.length})</TabsTrigger>
              <TabsTrigger value="resolvidos">Resolvidos ({resolvidos.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="pendentes" className="mt-4">
              <TurmaGroupList items={pendentes} />
            </TabsContent>
            <TabsContent value="resolvidos" className="mt-4">
              <TurmaGroupList items={resolvidos} />
            </TabsContent>
          </Tabs>
        )}

        {/* Resolve dialog */}
        <Dialog open={!!resolveDialogFb} onOpenChange={(v) => { if (!v) setResolveDialogFb(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Resolver Feedback</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Detalhes da resolução (opcional)</label>
              <Textarea value={detalhesResolucao} onChange={(e) => setDetalhesResolucao(e.target.value)} placeholder="Descreva a resolução..." rows={3} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setResolveDialogFb(null)}>Cancelar</Button>
              <Button onClick={() => resolveDialogFb && updateStatus(resolveDialogFb, 'resolvido', detalhesResolucao)} disabled={updating}>
                {updating && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Resolver
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Vincular Step dialog */}
        <Dialog open={!!stepDialogFb} onOpenChange={(v) => { if (!v) setStepDialogFb(null); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Vincular feedback a um step da aula</DialogTitle>
            </DialogHeader>
            {stepDialogFb && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{getAlunoNome(stepDialogFb.aluno_id)}</span>
                  {stepDialogFb.turma_id && (
                    <> · {getTurmaLabel(stepDialogFb.turma_id)}</>
                  )}
                </p>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">Step da aula</label>
                  <Select value={stepDialogValue} onValueChange={setStepDialogValue}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem step</SelectItem>
                      {Array.from({ length: stepDialogMaxSteps }, (_, i) => i + 1).map(n => (
                        <SelectItem key={n} value={String(n)}>Step {n}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setStepDialogFb(null)}>Cancelar</Button>
              <Button onClick={saveStep} disabled={savingStep}>
                {savingStep && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Salvar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Lançar Feedback dialog */}
        <Dialog open={novoDialogOpen} onOpenChange={setNovoDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Lançar Feedback</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Turma *</label>
                <Select
                  value={novoTurmaId}
                  onValueChange={(v) => {
                    setNovoTurmaId(v);
                    setNovoAlunoId('');
                    setNovoStep('none');
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a turma" />
                  </SelectTrigger>
                  <SelectContent>
                    {turmasParaLancar.length === 0 && (
                      <div className="px-2 py-1.5 text-xs text-muted-foreground">Nenhuma turma disponível</div>
                    )}
                    {turmasParaLancar.map((t: any) => (
                      <SelectItem key={t.id} value={t.id}>
                        {formatTurmaLabel(t, livros as any, professors as any)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Aluno *</label>
                <Select value={novoAlunoId} onValueChange={setNovoAlunoId} disabled={!novoTurmaId}>
                  <SelectTrigger>
                    <SelectValue placeholder={novoTurmaId ? 'Selecione o aluno' : 'Selecione uma turma primeiro'} />
                  </SelectTrigger>
                  <SelectContent>
                    {alunosDaTurmaSelecionada.length === 0 && novoTurmaId && (
                      <div className="px-2 py-1.5 text-xs text-muted-foreground">Nenhum aluno ativo nesta turma</div>
                    )}
                    {alunosDaTurmaSelecionada.map((a: any) => (
                      <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Step da aula (opcional)</label>
                <Select value={novoStep} onValueChange={setNovoStep} disabled={!novoTurmaId}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem step</SelectItem>
                    {Array.from({ length: novoMaxSteps }, (_, i) => i + 1).map(n => (
                      <SelectItem key={n} value={String(n)}>Step {n}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Data da ocorrência *</label>
                <Input
                  type="date"
                  value={novoData}
                  onChange={(e) => setNovoData(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Descrição *</label>
                <Textarea
                  value={novoDescricao}
                  onChange={(e) => setNovoDescricao(e.target.value)}
                  placeholder="Descreva o feedback..."
                  rows={4}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setNovoDialogOpen(false)} disabled={savingNovo}>
                Cancelar
              </Button>
              <Button onClick={lancarFeedback} disabled={!novoCanSubmit}>
                {savingNovo && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Lançar Feedback
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PedagogicoLayout>
  );
}
