import { useState, useMemo, useCallback, useEffect } from 'react';
import { format, parseISO, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useTurmas } from '@/hooks/useTurmas';
import { usePedCursos } from '@/hooks/usePedCursos';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { ClipboardCheck, CheckCircle, History, CalendarIcon, Search, Trash2, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Label } from '@/components/ui/label';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { cn } from '@/lib/utils';
import { isKidsLivro, CONCEITOS_KIDS, conceitoBadgeClasses, type ConceitoKids } from '@/lib/kidsConstants';

export default function Provas() {
  const { user, isAdmin, escolaIds } = useAuth();
  const { turmas: allTurmas, turmaAlunos } = useTurmas();
  const { cursos, livros } = usePedCursos();
  const queryClient = useQueryClient();
  const [escolaFilter, setEscolaFilter] = useState('all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const turmas = useMemo(() => filterByEscola(allTurmas), [allTurmas, filterByEscola]);
  const [turmaFilter, setTurmaFilter] = useState('all');
  const [professorFilter, setProfessorFilter] = useState('all');
  const [notaInputs, setNotaInputs] = useState<Record<string, { listening: string; speaking: string; reading: string; overview: string; feedback: string; conceito_listening: string; conceito_speaking: string }>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [retroOpen, setRetroOpen] = useState(false);

  const { data: profilesData = [] } = useQuery({
    queryKey: ['profiles-for-provas'],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('user_id, nome');
      return data || [];
    },
  });

  const professorMap = useMemo(() => {
    const map: Record<string, string> = {};
    profilesData.forEach((p: any) => { map[p.user_id] = p.nome; });
    return map;
  }, [profilesData]);

  const { data: pendentes = [], isLoading } = useQuery({
    queryKey: ['provas-pendentes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('provas_pendentes')
        .select('*')
        .eq('corrigido', false)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: alunosData = [] } = useQuery({
    queryKey: ['alunos-for-provas', escolaIds],
    queryFn: async () => {
      if (!isAdmin && escolaIds.length === 0) return [];
      let query = supabase.from('alunos').select('id, nome');
      if (!isAdmin && escolaIds.length > 0) {
        query = query.in('escola_id', escolaIds);
      }
      const { data } = await query;
      return data || [];
    },
  });

  const alunoMap = useMemo(() => {
    const map: Record<string, string> = {};
    alunosData.forEach((a: any) => { map[a.id] = a.nome; });
    return map;
  }, [alunosData]);

  const accessibleTurmaIds = useMemo(() => new Set(turmas.map(t => t.id)), [turmas]);

  const filteredPendentes = useMemo(() => {
    const scoped = isAdmin ? pendentes : pendentes.filter((p: any) => !p.turma_id || accessibleTurmaIds.has(p.turma_id));
    return scoped.filter((p: any) => {
      if (turmaFilter !== 'all' && p.turma_id !== turmaFilter) return false;
      if (professorFilter !== 'all') {
        const turma = turmas.find(t => t.id === p.turma_id);
        if (!turma || turma.professor_id !== professorFilter) return false;
      }
      return true;
    });
  }, [pendentes, turmaFilter, professorFilter, isAdmin, accessibleTurmaIds, turmas]);

  const turmasComProvas = useMemo(() => {
    const ids = new Set(pendentes.map((p: any) => p.turma_id));
    return turmas.filter(t => ids.has(t.id));
  }, [pendentes, turmas]);

  const professoresComProvas = useMemo(() => {
    const turmaIds = new Set(pendentes.map((p: any) => p.turma_id).filter(Boolean));
    const profIds = new Set<string>();
    turmas.forEach(t => { if (turmaIds.has(t.id) && t.professor_id) profIds.add(t.professor_id); });
    return Array.from(profIds)
      .map(id => ({ id, nome: professorMap[id] || '' }))
      .filter(p => p.nome)
      .sort((a, b) => a.nome.localeCompare(b.nome));
  }, [pendentes, turmas, professorMap]);

  useEffect(() => {
    if (professorFilter !== 'all' && !professoresComProvas.some(p => p.id === professorFilter)) {
      setProfessorFilter('all');
    }
  }, [professoresComProvas, professorFilter]);

  const handleSaveNota = async (prova: any, isKids: boolean) => {
    const inputs = notaInputs[prova.id];
    if (!inputs || !user) return;
    const feedbackText = inputs.feedback?.trim() || null;
    setSaving(prev => ({ ...prev, [prova.id]: true }));

    let updatePayload: any = {
      feedback: feedbackText,
      corrigido: true,
      corrigido_por: user.id,
      corrigido_at: new Date().toISOString(),
    };

    if (isKids) {
      const cl = inputs.conceito_listening as ConceitoKids;
      const cs = inputs.conceito_speaking as ConceitoKids;
      if (!CONCEITOS_KIDS.includes(cl) || !CONCEITOS_KIDS.includes(cs)) {
        toast({ title: 'Conceito inválido', description: 'Selecione Listening e Speaking.', variant: 'destructive' });
        setSaving(prev => ({ ...prev, [prova.id]: false }));
        return;
      }
      updatePayload.conceito_listening = cl;
      updatePayload.conceito_speaking = cs;
    } else {
      const listening = parseFloat(inputs.listening);
      const speaking = parseFloat(inputs.speaking);
      const reading = parseFloat(inputs.reading);
      const overview = parseFloat(inputs.overview);
      const values = [listening, speaking, reading, overview];
      if (values.some(v => isNaN(v) || v < 0 || v > 10)) {
        toast({ title: 'Nota inválida', description: 'Todos os critérios devem ser de 0 a 10.', variant: 'destructive' });
        setSaving(prev => ({ ...prev, [prova.id]: false }));
        return;
      }
      const media = values.reduce((a, b) => a + b, 0) / 4;
      updatePayload.nota = Math.round(media * 100) / 100;
      updatePayload.nota_listening = listening;
      updatePayload.nota_speaking = speaking;
      updatePayload.nota_reading = reading;
      updatePayload.nota_overview = overview;
    }

    const { error } = await supabase
      .from('provas_pendentes')
      .update(updatePayload as any)
      .eq('id', prova.id);

    if (error) {
      toast({ title: 'Erro', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Nota lançada com sucesso!' });
      queryClient.invalidateQueries({ queryKey: ['provas-pendentes'] });
    }
    setSaving(prev => ({ ...prev, [prova.id]: false }));
  };

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
         <div className="flex items-center gap-4 flex-wrap">
            <h1 className="text-2xl font-bold text-foreground">Provas Pendentes</h1>
            <AdminFilters escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter} regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter} />
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setRetroOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Nota Retroativa
            </Button>
            <Badge variant="secondary" className="text-sm">
              <ClipboardCheck className="h-4 w-4 mr-1" />
              {filteredPendentes.length} pendente{filteredPendentes.length !== 1 ? 's' : ''}
            </Badge>
          </div>
        </div>

        <div className="flex gap-2 items-center flex-wrap">
          <Select value={turmaFilter} onValueChange={setTurmaFilter}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Filtrar por turma" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as turmas</SelectItem>
              {turmasComProvas.map(t => (
                <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={professorFilter} onValueChange={setProfessorFilter}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Filtrar por professor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os professores</SelectItem>
              {professoresComProvas.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="animate-pulse space-y-4">
            {[1,2,3].map(i => <div key={i} className="h-24 bg-muted rounded-lg" />)}
          </div>
        ) : filteredPendentes.length === 0 ? (
          <div className="text-center py-12">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-3" />
            <p className="text-lg font-medium text-foreground">Todas as provas estão corrigidas!</p>
            <p className="text-sm text-muted-foreground">Não há notas pendentes.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPendentes.map((prova: any) => {
              const turma = turmas.find(t => t.id === prova.turma_id);
              const livro = livros.find(l => l.id === prova.livro_id);
              const curso = turma ? cursos.find(c => c.id === turma.curso_id) : null;
              const isKids = isKidsLivro(prova.livro_id, livros);
              const emptyInputs = { listening: '', speaking: '', reading: '', overview: '', feedback: '', conceito_listening: '', conceito_speaking: '' };
              const inputs = notaInputs[prova.id] || emptyInputs;
              const canSave = isKids
                ? !!inputs.conceito_listening && !!inputs.conceito_speaking
                : !!inputs.listening && !!inputs.speaking && !!inputs.reading && !!inputs.overview;
              return (
                <Card key={prova.id} className="border-l-4" style={{ borderLeftColor: curso?.cor || 'hsl(var(--primary))' }}>
                  <CardContent className="p-4 space-y-3">
                    <div>
                      <div className="font-semibold text-foreground">{alunoMap[prova.aluno_id] || 'Aluno'}</div>
                      <div className="text-sm text-muted-foreground">{turma?.nome || '—'}</div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-xs">
                        📖 {livro?.nome || '—'}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        Step {prova.step_numero}
                      </Badge>
                      {isKids && <Badge variant="outline" className="text-xs bg-primary/10 border-primary/30">Kids</Badge>}
                    </div>
                    {isKids ? (
                      <div className="grid grid-cols-2 gap-2">
                        {(['conceito_listening', 'conceito_speaking'] as const).map(field => (
                          <div key={field} className="space-y-1">
                            <label className="text-xs text-muted-foreground">{field === 'conceito_listening' ? 'Listening' : 'Speaking'}</label>
                            <Select
                              value={inputs[field]}
                              onValueChange={v => setNotaInputs(prev => ({
                                ...prev,
                                [prova.id]: { ...(prev[prova.id] || emptyInputs), [field]: v }
                              }))}
                            >
                              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="—" /></SelectTrigger>
                              <SelectContent>
                                {CONCEITOS_KIDS.map(c => (
                                  <SelectItem key={c} value={c}>{c}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {(['listening', 'speaking', 'reading', 'overview'] as const).map(criterion => (
                          <div key={criterion} className="space-y-1">
                            <label className="text-xs text-muted-foreground capitalize">{criterion}</label>
                            <Input
                              type="number"
                              min="0"
                              max="10"
                              step="0.5"
                              placeholder="0-10"
                              value={inputs[criterion]}
                              onChange={e => setNotaInputs(prev => ({
                                ...prev,
                                [prova.id]: { ...(prev[prova.id] || emptyInputs), [criterion]: e.target.value }
                              }))}
                              className="h-8 text-sm"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">Feedback</label>
                      <Textarea
                        placeholder="Observações sobre o desempenho..."
                        value={inputs.feedback}
                        onChange={e => setNotaInputs(prev => ({
                          ...prev,
                          [prova.id]: { ...(prev[prova.id] || emptyInputs), feedback: e.target.value }
                        }))}
                        className="min-h-[60px] text-sm"
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        className="w-full"
                        disabled={!canSave || saving[prova.id]}
                        onClick={() => handleSaveNota(prova, isKids)}
                      >
                        {saving[prova.id] ? '...' : 'Lançar Nota'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* ── Histórico de Notas ── */}
        <HistoricoNotas turmas={turmas} livros={livros} cursos={cursos} alunoMap={alunoMap} isAdmin={isAdmin} accessibleTurmaIds={accessibleTurmaIds} />

        {/* ── Dialog Nota Retroativa ── */}
        <RetroDialog
          open={retroOpen}
          onOpenChange={setRetroOpen}
          turmas={turmas}
          livros={livros}
          alunosData={alunosData}
          turmaAlunos={turmaAlunos}
          user={user}
          queryClient={queryClient}
        />
      </div>
    </PedagogicoLayout>
  );
}

/* ────────────────────────────── Histórico Component ────────────────────────────── */

function HistoricoNotas({ turmas, livros, cursos, alunoMap, isAdmin, accessibleTurmaIds }: {
  turmas: any[];
  livros: any[];
  cursos: any[];
  alunoMap: Record<string, string>;
  isAdmin: boolean;
  accessibleTurmaIds: Set<string>;
}) {
  const [alunoSearch, setAlunoSearch] = useState('');
  const [professorFilter, setProfessorFilter] = useState('all');
  const [mesFilter, setMesFilter] = useState('all');
  const [livroFilter, setLivroFilter] = useState('all');
  const [stepFilter, setStepFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [editingProva, setEditingProva] = useState<any>(null);
  const [editInputs, setEditInputs] = useState({ listening: '', speaking: '', reading: '', overview: '', feedback: '', conceito_listening: '', conceito_speaking: '' });
  const [editSaving, setEditSaving] = useState(false);
  const queryClient = useQueryClient();

  const { data: historico = [], isLoading } = useQuery({
    queryKey: ['provas-historico'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('provas_pendentes')
        .select('*')
        .eq('corrigido', true)
        .order('corrigido_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: profilesData = [] } = useQuery({
    queryKey: ['profiles-for-provas'],
    queryFn: async () => {
      const { data } = await supabase.from('profiles').select('user_id, nome');
      return data || [];
    },
  });

  const professorMap = useMemo(() => {
    const map: Record<string, string> = {};
    profilesData.forEach((p: any) => { map[p.user_id] = p.nome; });
    return map;
  }, [profilesData]);

  const professores = useMemo(() => {
    const ids = new Set<string>();
    turmas.forEach(t => { if (t.professor_id) ids.add(t.professor_id); });
    return Array.from(ids).map(id => ({ id, nome: professorMap[id] || id })).filter(p => p.nome);
  }, [turmas, professorMap]);

  const livrosComProvas = useMemo(() => {
    const ids = new Set(historico.map((p: any) => p.livro_id));
    return livros.filter(l => ids.has(l.id));
  }, [historico, livros]);

  const stepsDisponiveis = useMemo(() => {
    const steps = new Set(historico.map((p: any) => p.step_numero));
    return Array.from(steps).sort((a, b) => a - b);
  }, [historico]);

  const mesesDisponiveis = useMemo(() => {
    const meses = new Set<string>();
    historico.forEach((p: any) => {
      if (p.corrigido_at) {
        const d = parseISO(p.corrigido_at);
        meses.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      }
    });
    return Array.from(meses).sort().reverse();
  }, [historico]);

  const filtered = useMemo(() => {
    const scoped = isAdmin ? historico : historico.filter((p: any) => accessibleTurmaIds.has(p.turma_id));
    return scoped.filter((p: any) => {
      if (alunoSearch) {
        const nome = alunoMap[p.aluno_id] || '';
        if (!nome.toLowerCase().includes(alunoSearch.toLowerCase())) return false;
      }
      if (professorFilter !== 'all') {
        const turma = turmas.find(t => t.id === p.turma_id);
        if (!turma || turma.professor_id !== professorFilter) return false;
      }
      if (mesFilter !== 'all' && p.corrigido_at) {
        const d = parseISO(p.corrigido_at);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (key !== mesFilter) return false;
      }
      if (livroFilter !== 'all' && p.livro_id !== livroFilter) return false;
      if (stepFilter !== 'all' && p.step_numero !== Number(stepFilter)) return false;
      if (dateFrom && p.corrigido_at && parseISO(p.corrigido_at) < dateFrom) return false;
      if (dateTo && p.corrigido_at && parseISO(p.corrigido_at) > dateTo) return false;
      return true;
    });
  }, [historico, alunoSearch, professorFilter, mesFilter, livroFilter, stepFilter, dateFrom, dateTo, alunoMap, turmas, isAdmin, accessibleTurmaIds]);

  const getMediaColor = (media: number) => {
    if (media >= 7) return 'text-green-600 dark:text-green-400';
    if (media >= 5) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  return (
    <div className="space-y-4 pt-6 border-t border-border">
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-bold text-foreground">Histórico de Notas</h2>
        <Badge variant="secondary" className="text-xs">{filtered.length} resultado{filtered.length !== 1 ? 's' : ''}</Badge>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2 items-end">
        <div className="relative w-48">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar aluno..."
            value={alunoSearch}
            onChange={e => setAlunoSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>

        <Select value={professorFilter} onValueChange={setProfessorFilter}>
          <SelectTrigger className="w-44 h-9 text-sm"><SelectValue placeholder="Professor" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos professores</SelectItem>
            {professores.map(p => <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={mesFilter} onValueChange={setMesFilter}>
          <SelectTrigger className="w-40 h-9 text-sm"><SelectValue placeholder="Mês" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos meses</SelectItem>
            {mesesDisponiveis.map(m => {
              const [y, mo] = m.split('-');
              const label = format(new Date(Number(y), Number(mo) - 1), 'MMM yyyy', { locale: ptBR });
              return <SelectItem key={m} value={m}>{label}</SelectItem>;
            })}
          </SelectContent>
        </Select>

        <Select value={livroFilter} onValueChange={setLivroFilter}>
          <SelectTrigger className="w-44 h-9 text-sm"><SelectValue placeholder="Livro" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos livros</SelectItem>
            {livrosComProvas.map(l => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={stepFilter} onValueChange={setStepFilter}>
          <SelectTrigger className="w-32 h-9 text-sm"><SelectValue placeholder="Step" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos steps</SelectItem>
            {stepsDisponiveis.map(s => <SelectItem key={s} value={String(s)}>Step {s}</SelectItem>)}
          </SelectContent>
        </Select>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={cn("h-9 text-sm", !dateFrom && "text-muted-foreground")}>
              <CalendarIcon className="h-3.5 w-3.5 mr-1" />
              {dateFrom ? format(dateFrom, 'dd/MM/yy') : 'De'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} className="p-3 pointer-events-auto" />
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className={cn("h-9 text-sm", !dateTo && "text-muted-foreground")}>
              <CalendarIcon className="h-3.5 w-3.5 mr-1" />
              {dateTo ? format(dateTo, 'dd/MM/yy') : 'Até'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar mode="single" selected={dateTo} onSelect={setDateTo} className="p-3 pointer-events-auto" />
          </PopoverContent>
        </Popover>

        {(alunoSearch || professorFilter !== 'all' || mesFilter !== 'all' || livroFilter !== 'all' || stepFilter !== 'all' || dateFrom || dateTo) && (
          <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => {
            setAlunoSearch(''); setProfessorFilter('all'); setMesFilter('all');
            setLivroFilter('all'); setStepFilter('all'); setDateFrom(undefined); setDateTo(undefined);
          }}>Limpar</Button>
        )}
      </div>

      {/* Tabela */}
      {isLoading ? (
        <div className="animate-pulse space-y-2">{[1,2,3].map(i => <div key={i} className="h-10 bg-muted rounded" />)}</div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhuma prova corrigida encontrada.</p>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Aluno</TableHead>
                <TableHead>Turma</TableHead>
                <TableHead>Livro</TableHead>
                <TableHead className="text-center">Step</TableHead>
                <TableHead className="text-center">Listening</TableHead>
                <TableHead className="text-center">Speaking</TableHead>
                <TableHead className="text-center">Reading</TableHead>
                <TableHead className="text-center">Overview</TableHead>
                <TableHead className="text-center">Média</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Professor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p: any) => {
                const turma = turmas.find(t => t.id === p.turma_id);
                const livro = livros.find(l => l.id === p.livro_id);
                const professor = turma?.professor_id ? professorMap[turma.professor_id] : '—';
                const isKids = isKidsLivro(p.livro_id, livros);
                const media = p.nota ?? ((p.nota_listening + p.nota_speaking + p.nota_reading + p.nota_overview) / 4);
                return (
                  <TableRow key={p.id} className="cursor-pointer hover:bg-muted/50" onClick={() => {
                    setEditingProva(p);
                    setEditInputs({
                      listening: String(p.nota_listening ?? ''),
                      speaking: String(p.nota_speaking ?? ''),
                      reading: String(p.nota_reading ?? ''),
                      overview: String(p.nota_overview ?? ''),
                      feedback: p.feedback || '',
                      conceito_listening: p.conceito_listening || '',
                      conceito_speaking: p.conceito_speaking || '',
                    });
                  }}>
                    <TableCell className="font-medium">{alunoMap[p.aluno_id] || '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{turma?.nome || '—'}</TableCell>
                    <TableCell className="text-sm">{livro?.nome || '—'}</TableCell>
                    <TableCell className="text-center"><Badge variant="outline" className="text-xs">{p.step_numero}</Badge></TableCell>
                    {isKids ? (
                      <>
                        <TableCell className="text-center text-sm" colSpan={2}>
                          <div className="flex items-center justify-center gap-1.5">
                            <Badge variant="outline" className={cn('text-xs', conceitoBadgeClasses(p.conceito_listening))}>L: {p.conceito_listening || '—'}</Badge>
                            <Badge variant="outline" className={cn('text-xs', conceitoBadgeClasses(p.conceito_speaking))}>S: {p.conceito_speaking || '—'}</Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-center text-sm text-muted-foreground" colSpan={2}>—</TableCell>
                        <TableCell className="text-center text-xs text-muted-foreground">Kids</TableCell>
                      </>
                    ) : (
                      <>
                        <TableCell className="text-center text-sm">{p.nota_listening ?? '—'}</TableCell>
                        <TableCell className="text-center text-sm">{p.nota_speaking ?? '—'}</TableCell>
                        <TableCell className="text-center text-sm">{p.nota_reading ?? '—'}</TableCell>
                        <TableCell className="text-center text-sm">{p.nota_overview ?? '—'}</TableCell>
                        <TableCell className={cn("text-center font-bold text-sm", getMediaColor(media))}>{media?.toFixed(1)}</TableCell>
                      </>
                    )}
                    <TableCell className="text-sm text-muted-foreground">{p.corrigido_at ? format(parseISO(p.corrigido_at), 'dd/MM/yy') : '—'}</TableCell>
                    <TableCell className="text-sm">{professor}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Dialog de Edição */}
      <Dialog open={!!editingProva} onOpenChange={open => { if (!open) setEditingProva(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Editar Prova — {editingProva ? alunoMap[editingProva.aluno_id] || 'Aluno' : ''} (Step {editingProva?.step_numero})
            </DialogTitle>
          </DialogHeader>
          {(() => {
            const isKidsEdit = editingProva ? isKidsLivro(editingProva.livro_id, livros) : false;
            if (isKidsEdit) {
              return (
                <div className="grid grid-cols-2 gap-3">
                  {(['conceito_listening', 'conceito_speaking'] as const).map(field => (
                    <div key={field} className="space-y-1">
                      <Label className="text-xs">{field === 'conceito_listening' ? 'Listening' : 'Speaking'}</Label>
                      <Select
                        value={editInputs[field]}
                        onValueChange={v => setEditInputs(prev => ({ ...prev, [field]: v }))}
                      >
                        <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="—" /></SelectTrigger>
                        <SelectContent>
                          {CONCEITOS_KIDS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              );
            }
            return (
              <div className="grid grid-cols-2 gap-3">
                {(['listening', 'speaking', 'reading', 'overview'] as const).map(criterion => (
                  <div key={criterion} className="space-y-1">
                    <Label className="text-xs capitalize">{criterion}</Label>
                    <Input
                      type="number" min="0" max="10" step="0.5"
                      value={editInputs[criterion]}
                      onChange={e => setEditInputs(prev => ({ ...prev, [criterion]: e.target.value }))}
                      className="h-9"
                    />
                  </div>
                ))}
              </div>
            );
          })()}
          <div className="space-y-1">
            <Label className="text-xs">Feedback</Label>
            <Textarea
              placeholder="Observações sobre o desempenho..."
              value={editInputs.feedback}
              onChange={e => setEditInputs(prev => ({ ...prev, feedback: e.target.value }))}
              className="min-h-[60px] text-sm"
            />
          </div>
          {(() => {
            if (editingProva && isKidsLivro(editingProva.livro_id, livros)) return null;
            const vals = [parseFloat(editInputs.listening), parseFloat(editInputs.speaking), parseFloat(editInputs.reading), parseFloat(editInputs.overview)];
            const allValid = vals.every(v => !isNaN(v) && v >= 0 && v <= 10);
            const media = allValid ? vals.reduce((a, b) => a + b, 0) / 4 : null;
            return media !== null ? (
              <p className="text-sm text-muted-foreground">Média: <span className={cn("font-bold", getMediaColor(media))}>{media.toFixed(1)}</span></p>
            ) : null;
          })()}
          <DialogFooter className="flex justify-between sm:justify-between gap-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" disabled={editSaving}>
                  <Trash2 className="h-3.5 w-3.5 mr-1" />Excluir
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir prova?</AlertDialogTitle>
                  <AlertDialogDescription>Tem certeza que deseja excluir esta prova? Esta ação não pode ser desfeita.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={async () => {
                    if (!editingProva) return;
                    setEditSaving(true);
                    const { error } = await supabase.from('provas_pendentes').delete().eq('id', editingProva.id);
                    if (error) {
                      toast({ title: 'Erro ao excluir', description: error.message, variant: 'destructive' });
                    } else {
                      toast({ title: 'Prova excluída com sucesso!' });
                      queryClient.invalidateQueries({ queryKey: ['provas-historico'] });
                      queryClient.invalidateQueries({ queryKey: ['provas-pendentes'] });
                      setEditingProva(null);
                    }
                    setEditSaving(false);
                  }}>Excluir</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Button disabled={editSaving} onClick={async () => {
              if (!editingProva) return;
              const isKidsEdit = isKidsLivro(editingProva.livro_id, livros);
              setEditSaving(true);
              let payload: any = { feedback: editInputs.feedback?.trim() || null };
              if (isKidsEdit) {
                if (!CONCEITOS_KIDS.includes(editInputs.conceito_listening as ConceitoKids) || !CONCEITOS_KIDS.includes(editInputs.conceito_speaking as ConceitoKids)) {
                  toast({ title: 'Conceito inválido', description: 'Selecione Listening e Speaking.', variant: 'destructive' });
                  setEditSaving(false);
                  return;
                }
                payload.conceito_listening = editInputs.conceito_listening;
                payload.conceito_speaking = editInputs.conceito_speaking;
              } else {
                const vals = [parseFloat(editInputs.listening), parseFloat(editInputs.speaking), parseFloat(editInputs.reading), parseFloat(editInputs.overview)];
                if (vals.some(v => isNaN(v) || v < 0 || v > 10)) {
                  toast({ title: 'Nota inválida', description: 'Todos os critérios devem ser de 0 a 10.', variant: 'destructive' });
                  setEditSaving(false);
                  return;
                }
                const media = vals.reduce((a, b) => a + b, 0) / 4;
                payload.nota_listening = vals[0];
                payload.nota_speaking = vals[1];
                payload.nota_reading = vals[2];
                payload.nota_overview = vals[3];
                payload.nota = Math.round(media * 100) / 100;
              }
              const { error } = await supabase.from('provas_pendentes').update(payload as any).eq('id', editingProva.id);
              if (error) {
                toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' });
              } else {
                toast({ title: 'Nota atualizada com sucesso!' });
                queryClient.invalidateQueries({ queryKey: ['provas-historico'] });
                queryClient.invalidateQueries({ queryKey: ['provas-pendentes'] });
                setEditingProva(null);
              }
              setEditSaving(false);
            }}>
              {editSaving ? '...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ────────────────────────────── Retro Dialog ────────────────────────────── */

function RetroDialog({ open, onOpenChange, turmas, livros, alunosData, turmaAlunos, user, queryClient }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  turmas: any[];
  livros: any[];
  alunosData: any[];
  turmaAlunos: any[];
  user: any;
  queryClient: any;
}) {
  const [selectedAlunoId, setSelectedAlunoId] = useState('');
  const [selectedTurmaId, setSelectedTurmaId] = useState('');
  const [selectedLivroId, setSelectedLivroId] = useState('');
  const [step, setStep] = useState('');
  const [grades, setGrades] = useState({ listening: '', speaking: '', reading: '', overview: '' });
  const [conceitos, setConceitos] = useState({ listening: '', speaking: '' });
  const [feedback, setFeedback] = useState('');
  const [examDate, setExamDate] = useState<Date | undefined>();
  const [saving, setSaving] = useState(false);
  const [alunoSearch, setAlunoSearch] = useState('');

  // Find turmas for selected aluno
  const alunoTurmas = useMemo(() => {
    if (!selectedAlunoId) return [];
    return turmas.filter(t => {
      return turmaAlunos.some((a: any) => a.turma_id === t.id && a.aluno_id === selectedAlunoId);
    });
  }, [selectedAlunoId, turmas, turmaAlunos]);

  // Auto-fill turma when livro is selected (if aluno has a turma with that livro)
  const autoFillTurma = useCallback((livroId: string, alunoId: string) => {
    if (!livroId || !alunoId) return;
    const match = turmas.find(t =>
      t.livro_atual_id === livroId &&
      turmaAlunos.some((a: any) => a.turma_id === t.id && a.aluno_id === alunoId)
    );
    setSelectedTurmaId(match?.id || '');
  }, [turmas, turmaAlunos]);

  // Filtered alunos for search
  const filteredAlunos = useMemo(() => {
    if (!alunoSearch) return alunosData.slice(0, 50);
    const q = alunoSearch.toLowerCase();
    return alunosData.filter((a: any) => a.nome.toLowerCase().includes(q)).slice(0, 50);
  }, [alunosData, alunoSearch]);

  const resetForm = () => {
    setSelectedAlunoId('');
    setSelectedTurmaId('');
    setSelectedLivroId('');
    setStep('');
    setGrades({ listening: '', speaking: '', reading: '', overview: '' });
    setConceitos({ listening: '', speaking: '' });
    setFeedback('');
    setExamDate(undefined);
    setAlunoSearch('');
  };

  const handleSave = async () => {
    if (!selectedAlunoId || !selectedLivroId || !step || !user) {
      toast({ title: 'Preencha todos os campos obrigatórios', variant: 'destructive' });
      return;
    }
    const isKids = isKidsLivro(selectedLivroId, livros);
    const corrigidoAt = examDate ? examDate.toISOString() : new Date().toISOString();

    const record: any = {
      aluno_id: selectedAlunoId,
      livro_id: selectedLivroId,
      step_numero: Number(step),
      feedback: feedback.trim() || null,
      corrigido: true,
      corrigido_por: user.id,
      corrigido_at: corrigidoAt,
    };

    if (isKids) {
      if (!CONCEITOS_KIDS.includes(conceitos.listening as ConceitoKids) || !CONCEITOS_KIDS.includes(conceitos.speaking as ConceitoKids)) {
        toast({ title: 'Conceito inválido', description: 'Selecione Listening e Speaking.', variant: 'destructive' });
        return;
      }
      record.conceito_listening = conceitos.listening;
      record.conceito_speaking = conceitos.speaking;
    } else {
      const vals = [parseFloat(grades.listening), parseFloat(grades.speaking), parseFloat(grades.reading), parseFloat(grades.overview)];
      if (vals.some(v => isNaN(v) || v < 0 || v > 10)) {
        toast({ title: 'Nota inválida', description: 'Todos os critérios devem ser de 0 a 10.', variant: 'destructive' });
        return;
      }
      const media = Math.round((vals.reduce((a, b) => a + b, 0) / 4) * 100) / 100;
      record.nota_listening = vals[0];
      record.nota_speaking = vals[1];
      record.nota_reading = vals[2];
      record.nota_overview = vals[3];
      record.nota = media;
    }

    if (selectedTurmaId) record.turma_id = selectedTurmaId;

    setSaving(true);
    const { error } = await supabase
      .from('provas_pendentes')
      .upsert(record, { onConflict: selectedTurmaId ? 'turma_id,aluno_id,step_numero' : 'provas_pendentes_no_turma_unique' });

    if (error) {
      toast({ title: 'Erro ao salvar', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Nota retroativa lançada com sucesso!' });
      queryClient.invalidateQueries({ queryKey: ['provas-historico'] });
      queryClient.invalidateQueries({ queryKey: ['provas-pendentes'] });
      resetForm();
      onOpenChange(false);
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) resetForm(); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Lançar Nota Retroativa</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          {/* Aluno */}
          <div className="space-y-1">
            <Label className="text-sm font-medium">Aluno *</Label>
            <Input
              placeholder="Buscar aluno..."
              value={alunoSearch}
              onChange={e => { setAlunoSearch(e.target.value); setSelectedAlunoId(''); setSelectedTurmaId(''); }}
              className="h-9 text-sm"
            />
            {alunoSearch && !selectedAlunoId && filteredAlunos.length > 0 && (
              <div className="border rounded-md max-h-32 overflow-y-auto bg-popover">
                {filteredAlunos.map((a: any) => (
                  <button
                    key={a.id}
                    className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent transition-colors"
                    onClick={() => { setSelectedAlunoId(a.id); setAlunoSearch(a.nome); if (selectedLivroId) autoFillTurma(selectedLivroId, a.id); else setSelectedTurmaId(''); }}
                  >
                    {a.nome}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Livro */}
          <div className="space-y-1">
            <Label className="text-sm font-medium">Livro *</Label>
            <Select value={selectedLivroId} onValueChange={v => {
              setSelectedLivroId(v);
              autoFillTurma(v, selectedAlunoId);
            }}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Selecione o livro" /></SelectTrigger>
              <SelectContent>
                {livros.map(l => (
                  <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Turma (opcional) */}
          <div className="space-y-1">
            <Label className="text-sm font-medium">Turma <span className="text-muted-foreground font-normal">(opcional)</span></Label>
            <Select value={selectedTurmaId} onValueChange={setSelectedTurmaId}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Selecione a turma (opcional)" /></SelectTrigger>
              <SelectContent>
                {(selectedAlunoId ? alunoTurmas : turmas).map(t => (
                  <SelectItem key={t.id} value={t.id}>{t.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Step */}
          <div className="space-y-1">
            <Label className="text-sm font-medium">Step *</Label>
            <Input
              type="number"
              min="1"
              max="20"
              placeholder="Número do step"
              value={step}
              onChange={e => setStep(e.target.value)}
              className="h-9 text-sm"
            />
          </div>

          {/* Notas / Conceitos */}
          {(() => {
            const isKids = isKidsLivro(selectedLivroId, livros);
            if (isKids) {
              return (
                <div className="grid grid-cols-2 gap-3">
                  {(['listening', 'speaking'] as const).map(criterion => (
                    <div key={criterion} className="space-y-1">
                      <Label className="text-xs capitalize">{criterion} *</Label>
                      <Select
                        value={conceitos[criterion]}
                        onValueChange={v => setConceitos(prev => ({ ...prev, [criterion]: v }))}
                      >
                        <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Conceito" /></SelectTrigger>
                        <SelectContent>
                          {CONCEITOS_KIDS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              );
            }
            return (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {(['listening', 'speaking', 'reading', 'overview'] as const).map(criterion => (
                    <div key={criterion} className="space-y-1">
                      <Label className="text-xs capitalize">{criterion} *</Label>
                      <Input
                        type="number" min="0" max="10" step="0.5" placeholder="0-10"
                        value={grades[criterion]}
                        onChange={e => setGrades(prev => ({ ...prev, [criterion]: e.target.value }))}
                        className="h-9 text-sm"
                      />
                    </div>
                  ))}
                </div>
                {(() => {
                  const vals = [parseFloat(grades.listening), parseFloat(grades.speaking), parseFloat(grades.reading), parseFloat(grades.overview)];
                  const allValid = vals.every(v => !isNaN(v) && v >= 0 && v <= 10);
                  if (!allValid) return null;
                  const media = vals.reduce((a, b) => a + b, 0) / 4;
                  return <p className="text-sm text-muted-foreground">Média: <span className="font-bold">{media.toFixed(1)}</span></p>;
                })()}
              </>
            );
          })()}

          {/* Feedback */}
          <div className="space-y-1">
            <Label className="text-sm font-medium">Feedback</Label>
            <Textarea
              placeholder="Observações sobre o desempenho..."
              value={feedback}
              onChange={e => setFeedback(e.target.value)}
              className="min-h-[60px] text-sm"
            />
          </div>

          {/* Data da prova */}
          <div className="space-y-1">
            <Label className="text-sm font-medium">Data da prova</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-full justify-start text-left h-9 text-sm font-normal", !examDate && "text-muted-foreground")}>
                  <CalendarIcon className="h-3.5 w-3.5 mr-2" />
                  {examDate ? format(examDate, 'dd/MM/yyyy') : 'Selecione a data'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={examDate}
                  onSelect={setExamDate}
                  disabled={date => date > new Date()}
                  className="p-3 pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { resetForm(); onOpenChange(false); }}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Salvando...' : 'Lançar Nota'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
