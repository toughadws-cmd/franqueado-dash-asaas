import { useState, useMemo } from 'react';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { EscolaSelectorCTA } from '@/components/EscolaSelectorCTA';
import { useEscolas } from '@/hooks/useEscolas';
import { useAlunos } from '@/hooks/useAlunos';
import { useContratos } from '@/hooks/useContratos';
import { useTurmas } from '@/hooks/useTurmas';
import { usePresencas } from '@/hooks/usePresencas';
import { useReposicoes } from '@/hooks/useReposicoes';
import { usePedCursos } from '@/hooks/usePedCursos';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, MessageSquare, CheckCircle, Clock, Search, RefreshCw, ArrowRight, AlertTriangle, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { format, addMonths, differenceInDays } from 'date-fns';

type FeedbackStatus = 'todos' | 'em_aberto' | 'resolvido';

export default function Retencao() {
  const { user, escolaIds, isFranqueado, isAdmin } = useAuth();
  const { escolas } = useEscolas();
  const escolasVisiveis = escolas.filter(e => escolaIds.includes(e.id));
  const { alunos } = useAlunos();
  const { contratos, updateContrato } = useContratos();
  const { turmas } = useTurmas();
  const { presencas, fetchPresencas } = usePresencas();
  const { reposicoes } = useReposicoes();
  const { livros } = usePedCursos();
  const queryClient = useQueryClient();

  // Feedback states
  const [fbStatusFilter, setFbStatusFilter] = useState<FeedbackStatus>('em_aberto');
  const [fbSearch, setFbSearch] = useState('');
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [resolvingFb, setResolvingFb] = useState<any>(null);
  const [resolveDetails, setResolveDetails] = useState('');

  // Rematrícula states
  const [rematPeriod, setRematPeriod] = useState<'mes' | '3meses' | '6meses' | 'vencidos'>('mes');
  const [rematDialogOpen, setRematDialogOpen] = useState(false);
  const [rematAluno, setRematAluno] = useState<any>(null);
  const [rematOption, setRematOption] = useState<'mesma' | 'nova'>('mesma');
  const [rematTurmaId, setRematTurmaId] = useState('');
  const [rematDataFim, setRematDataFim] = useState('');
  const [rematValorMensalidade, setRematValorMensalidade] = useState('');
  const [rematDataVencimento, setRematDataVencimento] = useState('');
  const [rematParcelas, setRematParcelas] = useState('12');
  const [rematTaxaRematricula, setRematTaxaRematricula] = useState('0');

  // Fetch feedbacks
  const { data: feedbacks = [], isLoading: loadingFb } = useQuery({
    queryKey: ['feedback-administrativo', escolaIds],
    queryFn: async () => {
      if (!escolaIds.length) return [];
      const { data, error } = await supabase
        .from('feedback_administrativo')
        .select('*')
        .in('escola_id', escolaIds)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: escolaIds.length > 0,
  });

  const filteredFeedbacks = useMemo(() => {
    let list = feedbacks;
    if (fbStatusFilter !== 'todos') list = list.filter((f: any) => f.status === fbStatusFilter);
    if (fbSearch.trim()) {
      const s = fbSearch.toLowerCase();
      const matchingAlunoIds = alunos.filter(a => a.nome.toLowerCase().includes(s)).map(a => a.id);
      list = list.filter((f: any) => matchingAlunoIds.includes(f.aluno_id));
    }
    return list;
  }, [feedbacks, fbStatusFilter, fbSearch, alunos]);

  const getAlunoNome = (id: string) => alunos.find(a => a.id === id)?.nome || '—';

  const handleResolve = async () => {
    if (!resolvingFb || !resolveDetails.trim()) {
      toast.error('Preencha os detalhes da resolução');
      return;
    }
    const { error } = await supabase
      .from('feedback_administrativo')
      .update({
        status: 'resolvido',
        detalhes_resolucao: resolveDetails,
        resolvido_at: new Date().toISOString(),
        resolvido_por: user?.id,
      })
      .eq('id', resolvingFb.id);
    if (error) { toast.error('Erro ao resolver feedback'); return; }
    toast.success('Feedback resolvido!');
    setResolveDialogOpen(false);
    setResolvingFb(null);
    setResolveDetails('');
    queryClient.invalidateQueries({ queryKey: ['feedback-administrativo'] });
  };

  // Rematrícula logic
  const hoje = new Date();
  const rematLimite = rematPeriod === 'vencidos' ? hoje : rematPeriod === 'mes' ? addMonths(hoje, 1) : rematPeriod === '3meses' ? addMonths(hoje, 3) : addMonths(hoje, 6);

  const alunosRemat = useMemo(() => {
    const contratosAtivos = contratos.filter((c: any) => c.status === 'ativo' && c.data_fim);
    return contratosAtivos
      .filter((c: any) => {
        const dataFim = new Date(c.data_fim + 'T00:00:00');
        if (rematPeriod === 'vencidos') {
          return dataFim < hoje;
        }
        return dataFim >= hoje && dataFim <= rematLimite;
      })
      .map((c: any) => {
        const aluno = alunos.find(a => a.id === c.aluno_id);
        const turma = turmas.find((t: any) => t.id === c.turma_id);
        return { ...c, aluno, turma, diasRestantes: differenceInDays(new Date(c.data_fim + 'T00:00:00'), hoje) };
      })
      .filter((c: any) => c.aluno)
      .sort((a: any, b: any) => a.diasRestantes - b.diasRestantes);
  }, [contratos, alunos, turmas, rematPeriod, rematLimite]);

  const turmasDisponiveis = turmas.filter((t: any) => t.status === 'aberta');

  const handleRemat = async () => {
    if (!rematAluno) return;
    const contrato = rematAluno;
    const qtdParcelas = Number(rematParcelas) || 12;
    const valorMens = Number(rematValorMensalidade) || Number(contrato.valor_mensalidade) || 0;
    const taxaRemat = Number(rematTaxaRematricula) || 0;

    if (rematOption === 'mesma') {
      const novaDataFim = rematDataFim || format(addMonths(new Date(contrato.data_fim + 'T00:00:00'), qtdParcelas), 'yyyy-MM-dd');
      await updateContrato.mutateAsync({ id: contrato.id, data_fim: novaDataFim, valor_mensalidade: valorMens, quantidade_parcelas: qtdParcelas, taxa_matricula: taxaRemat });
      toast.success('Contrato renovado na mesma turma!');
    } else {
      if (!rematTurmaId) { toast.error('Selecione a nova turma'); return; }
      const novaDataFim = rematDataFim || format(addMonths(hoje, qtdParcelas), 'yyyy-MM-dd');
      const { error } = await supabase.from('contratos').insert({
        escola_id: contrato.escola_id,
        aluno_id: contrato.aluno_id,
        plano_id: contrato.plano_id,
        turma_id: rematTurmaId,
        valor_mensalidade: valorMens,
        valor_material: contrato.valor_material,
        taxa_matricula: taxaRemat,
        quantidade_parcelas: qtdParcelas,
        data_inicio: format(hoje, 'yyyy-MM-dd'),
        data_fim: novaDataFim,
        status: 'ativo',
      });
      if (error) { toast.error('Erro ao criar novo contrato'); return; }
      await updateContrato.mutateAsync({ id: contrato.id, status: 'finalizado' });
      toast.success('Rematrícula realizada com nova turma!');
    }

    // Generate financial plan (receitas)
    const baseDateStr = rematDataVencimento || format(hoje, 'yyyy-MM-dd');
    const baseDate = new Date(baseDateStr + 'T12:00:00');

    // Taxa de rematrícula
    if (taxaRemat > 0) {
      await supabase.from('receitas').insert({
        escola_id: contrato.escola_id,
        aluno_id: contrato.aluno_id,
        tipo: 'taxa_matricula',
        valor: taxaRemat,
        data_vencimento: format(hoje, 'yyyy-MM-dd'),
        pago: false,
        mes_referencia: hoje.getMonth() + 1,
        ano_referencia: hoje.getFullYear(),
        total_parcelas: 1,
        parcela_atual: 1,
      } as any);
    }

    // Mensalidades
    if (valorMens > 0) {
      for (let i = 0; i < qtdParcelas; i++) {
        const venc = addMonths(baseDate, i);
        await supabase.from('receitas').insert({
          escola_id: contrato.escola_id,
          aluno_id: contrato.aluno_id,
          tipo: 'mensalidade',
          valor: valorMens,
          data_vencimento: format(venc, 'yyyy-MM-dd'),
          pago: false,
          mes_referencia: venc.getMonth() + 1,
          ano_referencia: venc.getFullYear(),
          total_parcelas: qtdParcelas,
          parcela_atual: i + 1,
        } as any);
      }
    }

    setRematDialogOpen(false);
    setRematAluno(null);
    setRematOption('mesma');
    setRematTurmaId('');
    setRematDataFim('');
    setRematValorMensalidade('');
    setRematDataVencimento('');
    setRematParcelas('12');
    setRematTaxaRematricula('0');
    queryClient.invalidateQueries({ queryKey: ['receitas'] });
  };

  return (
    <AdministrativoLayout>
      <div className="space-y-8">
        {/* Escola selector for franqueados */}
        {isFranqueado && !isAdmin && escolasVisiveis.length > 1 && (
          <EscolaSelectorCTA
            escolas={escolasVisiveis}
            selectedId="all"
            onSelect={() => {}}
          />
        )}

        <div className="flex items-center gap-3">
          <ShieldCheck className="h-7 w-7 text-primary" />
          <h1 className="text-2xl font-bold text-foreground">Painel de Retenção</h1>
        </div>

        {/* SEÇÃO 1: FEEDBACKS */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Feedbacks Administrativos
          </h2>

          <div className="flex flex-wrap gap-3 items-center">
            <div className="flex gap-2">
              {([
                { value: 'em_aberto' as FeedbackStatus, label: 'Em aberto', icon: Clock },
                { value: 'resolvido' as FeedbackStatus, label: 'Resolvidos', icon: CheckCircle },
                { value: 'todos' as FeedbackStatus, label: 'Todos', icon: MessageSquare },
              ]).map(tab => (
                <button
                  key={tab.value}
                  onClick={() => setFbStatusFilter(tab.value)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
                    fbStatusFilter === tab.value
                      ? 'bg-primary/15 border-primary/30 text-primary'
                      : 'bg-background/50 border-border/30 text-muted-foreground hover:bg-muted/50'
                  }`}
                >
                  <tab.icon className="h-3.5 w-3.5 inline mr-1.5" />
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar por aluno..." value={fbSearch} onChange={e => setFbSearch(e.target.value)} className="pl-9" />
            </div>
          </div>

          {loadingFb ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : filteredFeedbacks.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">Nenhum feedback encontrado</CardContent></Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredFeedbacks.map((fb: any) => (
                <Card key={fb.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="pt-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-sm text-foreground">{getAlunoNome(fb.aluno_id)}</p>
                      {fb.status === 'em_aberto' ? (
                        <Badge
                          className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 cursor-pointer hover:opacity-80"
                          onClick={() => { setResolvingFb(fb); setResolveDialogOpen(true); }}
                        >
                          Em aberto
                        </Badge>
                      ) : (
                        <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                          Resolvido
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{fb.descricao}</p>
                    <p className="text-xs text-muted-foreground">{format(new Date(fb.created_at), 'dd/MM/yyyy HH:mm')}</p>
                    {fb.status === 'resolvido' && fb.detalhes_resolucao && (
                      <div className="mt-2 p-2 rounded-lg bg-green-50/50 dark:bg-green-900/10 border border-green-200/30">
                        <p className="text-xs font-medium text-green-800 dark:text-green-400">Resolução:</p>
                        <p className="text-xs text-muted-foreground">{fb.detalhes_resolucao}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* SEÇÃO 2: REMATRÍCULA */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Alunos para Rematrícula
          </h2>

          <div className="flex gap-2 flex-wrap">
            {([
              { value: 'vencidos' as const, label: 'Já vencidos' },
              { value: 'mes' as const, label: 'Dentro do mês' },
              { value: '3meses' as const, label: 'Próximos 3 meses' },
              { value: '6meses' as const, label: 'Próximos 6 meses' },
            ]).map(tab => (
              <button
                key={tab.value}
                onClick={() => setRematPeriod(tab.value)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
                  rematPeriod === tab.value
                    ? 'bg-primary/15 border-primary/30 text-primary'
                    : 'bg-background/50 border-border/30 text-muted-foreground hover:bg-muted/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {alunosRemat.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">{rematPeriod === 'vencidos' ? 'Nenhum aluno com contrato vencido' : 'Nenhum aluno com contrato encerrando neste período'}</CardContent></Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {alunosRemat.map((item: any) => (
                <Card key={item.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="pt-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-sm text-foreground">{item.aluno?.nome}</p>
                        <p className="text-xs text-muted-foreground">{item.turma?.nome || 'Sem turma'}</p>
                      </div>
                      <Badge className={
                        item.diasRestantes < 0
                          ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                          : item.diasRestantes <= 7
                            ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                            : item.diasRestantes <= 30
                              ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                              : 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                      }>
                        {item.diasRestantes < 0 ? `${Math.abs(item.diasRestantes)} dias atrás` : `${item.diasRestantes} dias`}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p>Fim do contrato: {format(new Date(item.data_fim + 'T00:00:00'), 'dd/MM/yyyy')}</p>
                    </div>
                    <Button
                      size="sm"
                      className="w-full gap-2"
                      onClick={() => { setRematAluno(item); setRematDialogOpen(true); }}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      Fazer Rematrícula
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Dialog resolver feedback */}
        <Dialog open={resolveDialogOpen} onOpenChange={setResolveDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Resolver Feedback</DialogTitle>
              <DialogDescription>
                Feedback de: {resolvingFb ? getAlunoNome(resolvingFb.aluno_id) : ''}
              </DialogDescription>
            </DialogHeader>
            {resolvingFb && (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-muted/50 text-sm">{resolvingFb.descricao}</div>
                <div className="space-y-2">
                  <Label>Detalhes da resolução</Label>
                  <Textarea
                    value={resolveDetails}
                    onChange={e => setResolveDetails(e.target.value)}
                    placeholder="Descreva como o feedback foi resolvido..."
                    rows={4}
                  />
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setResolveDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleResolve}>Marcar como Resolvido</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Dialog rematrícula */}
        <Dialog open={rematDialogOpen} onOpenChange={setRematDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Fazer Rematrícula</DialogTitle>
              <DialogDescription>
                Aluno: {rematAluno?.aluno?.nome} — Contrato encerra em {rematAluno ? format(new Date(rematAluno.data_fim + 'T00:00:00'), 'dd/MM/yyyy') : ''}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Opção de rematrícula</Label>
                <Select value={rematOption} onValueChange={(v: any) => setRematOption(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mesma">Continuar na mesma turma</SelectItem>
                    <SelectItem value="nova">Nova turma</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {rematOption === 'nova' && (
                <div className="space-y-2">
                  <Label>Selecionar nova turma</Label>
                  <Select value={rematTurmaId} onValueChange={setRematTurmaId}>
                    <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                    <SelectContent>
                      {turmasDisponiveis.map((t: any) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.nome} — {t.dias_semana} {t.horario}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label>Nova data de fim do contrato (opcional)</Label>
                <Input type="date" value={rematDataFim} onChange={e => setRematDataFim(e.target.value)} />
              </div>

              <div className="rounded-lg border border-dashed border-primary/40 bg-muted/30 p-4 space-y-3 mt-2">
                <p className="text-sm font-medium text-primary">Plano Financeiro</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Valor da mensalidade</Label>
                    <Input type="number" step="0.01" value={rematValorMensalidade} onChange={e => setRematValorMensalidade(e.target.value)} placeholder={String(rematAluno?.valor_mensalidade || '0')} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Nº de parcelas</Label>
                    <Input type="number" value={rematParcelas} onChange={e => setRematParcelas(e.target.value)} min="1" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Vencimento 1ª parcela</Label>
                    <Input type="date" value={rematDataVencimento} onChange={e => setRematDataVencimento(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Taxa de rematrícula (R$)</Label>
                    <Input type="number" step="0.01" value={rematTaxaRematricula} onChange={e => setRematTaxaRematricula(e.target.value)} placeholder="0" />
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRematDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleRemat}>Confirmar Rematrícula</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* SEÇÃO 3: FALTAS CONSECUTIVAS */}
        <FaltasConsecutivasSection alunos={alunos} turmas={turmas} presencas={presencas} reposicoes={reposicoes} livros={livros} />

        {/* SEÇÃO 4: NOTAS BAIXAS */}
        <NotasBaixasSection alunos={alunos} turmas={turmas} livros={livros} escolaIds={escolaIds} />
      </div>
    </AdministrativoLayout>
  );
}

function FaltasConsecutivasSection({ alunos, turmas, presencas, reposicoes, livros }: any) {
  const alunosFaltosos = useMemo(() => {
    const repoAlunoIds = new Set(reposicoes.filter((r: any) => r.status === 'concluida').map((r: any) => `${r.aluno_id}_${r.data_falta}`));
    const grouped: Record<string, { aluno: any; turma: any; faltas: string[] }> = {};

    const presencasByAlunoTurma: Record<string, any[]> = {};
    presencas.forEach((p: any) => {
      const key = `${p.aluno_id}_${p.turma_id}`;
      if (!presencasByAlunoTurma[key]) presencasByAlunoTurma[key] = [];
      presencasByAlunoTurma[key].push(p);
    });

    Object.entries(presencasByAlunoTurma).forEach(([key, records]) => {
      const sorted = (records as any[]).sort((a, b) => a.data_aula.localeCompare(b.data_aula));
      let consecutivas: string[] = [];
      for (const p of sorted) {
        if (!p.presente && !repoAlunoIds.has(`${p.aluno_id}_${p.data_aula}`)) {
          consecutivas.push(p.data_aula);
        } else {
          if (consecutivas.length >= 2) {
            const aluno = alunos.find((a: any) => a.id === p.aluno_id);
            const turma = turmas.find((t: any) => t.id === p.turma_id);
            if (aluno && aluno.status === 'ativo') {
              grouped[key] = { aluno, turma, faltas: [...consecutivas] };
            }
          }
          consecutivas = [];
        }
      }
      if (consecutivas.length >= 2) {
        const first = sorted[0];
        const aluno = alunos.find((a: any) => a.id === first.aluno_id);
        const turma = turmas.find((t: any) => t.id === first.turma_id);
        if (aluno && aluno.status === 'ativo') {
          grouped[key] = { aluno, turma, faltas: [...consecutivas] };
        }
      }
    });
    return Object.values(grouped);
  }, [alunos, turmas, presencas, reposicoes]);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
        <AlertTriangle className="h-5 w-5 text-red-500" />
        Faltas Consecutivas (2+)
      </h2>
      {alunosFaltosos.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">Nenhum aluno com faltas consecutivas</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {alunosFaltosos.map((item: any, i: number) => {
            const livro = livros.find((l: any) => l.id === item.turma?.livro_id);
            return (
              <Card key={i} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-4 space-y-2">
                  <p className="font-semibold text-sm text-foreground">{item.aluno.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.turma?.nome} — {item.turma?.dias_semana} {item.turma?.horario}
                    {livro && ` — ${livro.nome}`}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {item.faltas.map((d: string) => (
                      <Badge key={d} variant="destructive" className="text-xs">
                        {format(new Date(d + 'T12:00:00'), 'dd/MM/yyyy')}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NotasBaixasSection({ alunos, turmas, livros, escolaIds }: any) {
  const { data: provasBaixas = [] } = useQuery({
    queryKey: ['provas_baixas', escolaIds],
    queryFn: async () => {
      if (!escolaIds?.length) return [];
      const { data } = await supabase
        .from('provas_pendentes')
        .select('*')
        .eq('corrigido', true)
        .lt('nota', 6);
      return data || [];
    },
    enabled: !!escolaIds?.length,
  });

  const provasComDados = useMemo(() => {
    return provasBaixas.map((p: any) => {
      const aluno = alunos.find((a: any) => a.id === p.aluno_id);
      const turma = turmas.find((t: any) => t.id === p.turma_id);
      const livro = livros.find((l: any) => l.id === p.livro_id);
      return { ...p, aluno, turma, livro };
    }).filter((p: any) => p.aluno && p.aluno.status === 'ativo');
  }, [provasBaixas, alunos, turmas, livros]);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
        <BookOpen className="h-5 w-5 text-amber-500" />
        Notas Inferiores a 6,0
      </h2>
      {provasComDados.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">Nenhum aluno com nota inferior a 6,0</CardContent></Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {provasComDados.map((item: any) => (
            <Card key={item.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-4 space-y-2">
                <div className="flex items-start justify-between">
                  <p className="font-semibold text-sm text-foreground">{item.aluno?.nome}</p>
                  <Badge variant="destructive">{Number(item.nota).toFixed(1)}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.turma?.nome} — {item.livro?.nome || '—'} — Step {item.step_numero}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
