import { PedagogicoLayout } from '@/components/layout/PedagogicoLayout';
import { useAlunos } from '@/hooks/useAlunos';
import { useTurmas } from '@/hooks/useTurmas';
import { usePresencas } from '@/hooks/usePresencas';
import { usePedCursos } from '@/hooks/usePedCursos';
import { useAuth } from '@/contexts/AuthContext';
import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, UserX, Lock, CalendarX, RefreshCw, BookOpen, TrendingDown, Clock, AlertTriangle, BarChart3, ArrowRightLeft, MessageSquarePlus } from 'lucide-react';
import { ModernProgressList } from '@/components/dashboard/ModernProgressList';
import { differenceInMonths } from 'date-fns';
import { CardDetailDialog } from '@/components/pedagogico/CardDetailDialog';
import { supabase } from '@/integrations/supabase/client';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { TransferAlunoDialog } from '@/components/pedagogico/TransferAlunoDialog';
import { Button } from '@/components/ui/button';

export default function DashboardPedagogico() {
  const { isProfessor, isAdmin, isFranqueado, isCoordenadorPedagogico, isAdm } = useAuth();
  const isProfessorOnly = isProfessor && !isAdmin && !isFranqueado && !isCoordenadorPedagogico && !isAdm;
  const [activeCard, setActiveCard] = useState<string | null>(null);
  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const [escolaFilter, setEscolaFilter] = useState('all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { alunos: allAlunos, loading: loadingAlunos, fetchAlunos } = useAlunos();
  const allFilteredAlunos = useMemo(() => filterByEscola(allAlunos), [allAlunos, filterByEscola]);
  const { turmas: allTurmas, turmaAlunos: allTurmaAlunos, loading: loadingTurmas, fetchTurmas, addAlunoToTurma, removeAlunoFromTurma } = useTurmas();
  const turmas = useMemo(() => filterByEscola(allTurmas), [allTurmas, filterByEscola]);
  const turmaIds = useMemo(() => new Set(turmas.map(t => t.id)), [turmas]);
  const turmaAlunos = useMemo(() => {
    const filtered = allTurmaAlunos.filter(ta => turmaIds.has(ta.turma_id));
    return isProfessorOnly ? filtered.filter(ta => ta.status === 'ativo') : filtered;
  }, [allTurmaAlunos, turmaIds, isProfessorOnly]);

  // For professors: only show students in their turmas (active links only)
  const alunos = useMemo(() => {
    if (!isProfessorOnly) return allFilteredAlunos;
    const meusAlunoIds = new Set(turmaAlunos.map(ta => ta.aluno_id));
    return allFilteredAlunos.filter(a => meusAlunoIds.has(a.id));
  }, [isProfessorOnly, allFilteredAlunos, turmaAlunos]);
  const { presencas, fetchPresencas, loading: loadingPresencas } = usePresencas();
  const { cursos, livros } = usePedCursos();
  const [profiles, setProfiles] = useState<Array<{ user_id: string; nome: string }>>([]);

  useEffect(() => { fetchPresencas(); }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.rpc('get_profiles_for_ranking');
      if (data) setProfiles(data.map((p: any) => ({ user_id: p.user_id, nome: p.nome })));
    })();
  }, []);

  // Realtime: auto-refresh when presencas or turmas change
  useEffect(() => {
    const channel = supabase
      .channel('pedagogico-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'presencas' }, () => {
        fetchPresencas();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'turmas' }, () => {
        fetchTurmas();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchPresencas, fetchTurmas]);

  const stats = useMemo(() => {
    const total = alunos.length;
    const ativos = alunos.filter(a => a.status === 'ativo').length;
    const trancados = alunos.filter(a => a.status === 'trancado').length;
    const cancelados = alunos.filter(a => a.status === 'cancelado').length;
    const renovacoes = alunos.filter(a => a.data_renovacao).length;

    const turmasAbertas = turmas.filter(t => t.status === 'aberta');
    const turmasAbertasCount = turmasAbertas.length;

    const alunosPorTurma = turmasAbertasCount > 0
      ? (turmaAlunos.filter(ta => turmasAbertas.some(t => t.id === ta.turma_id)).length / turmasAbertasCount).toFixed(1)
      : '0';

    const turmasFinalizando = turmasAbertas.filter(t => {
      if (!t.livro_id) return false;
      const livro = livros.find(l => l.id === t.livro_id);
      if (!livro || livro.total_aulas === 0) return false;
      return t.aula_atual >= livro.total_aulas - 5;
    }).length;

    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const turmasSemPresenca = turmasAbertas.filter(t => {
      return !presencas.some(p => p.turma_id === t.id && new Date(p.data_aula) >= weekAgo);
    }).length;

    const thisMonth = presencas.filter(p => {
      const d = new Date(p.data_aula);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const faltasPerc = thisMonth.length > 0
      ? ((thisMonth.filter(p => !p.presente).length / thisMonth.length) * 100).toFixed(1)
      : '0';

    // Lifetime
    const lifetimeMonths = alunos.filter(a => a.data_ingresso).map(a => {
      const end = a.data_cancelamento ? new Date(a.data_cancelamento) : now;
      return differenceInMonths(end, new Date(a.data_ingresso));
    });
    const avgLifetime = lifetimeMonths.length > 0
      ? (lifetimeMonths.reduce((s, v) => s + v, 0) / lifetimeMonths.length).toFixed(1)
      : '0';

    // Churn
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const canceladosMes = alunos.filter(a => a.data_cancelamento && new Date(a.data_cancelamento) >= startOfMonth).length;
    const alunosInicioMes = total - canceladosMes;
    const churn = alunosInicioMes > 0 ? ((canceladosMes / alunosInicioMes) * 100).toFixed(1) : '0';

    // Por curso
    const porCurso = cursos.map(c => ({
      nome: c.nome,
      cor: c.cor,
      total: alunos.filter(a => a.curso_id === c.id && a.status === 'ativo').length,
    }));

    // Por gênero
    const porGenero = {
      M: alunos.filter(a => a.genero === 'M' && a.status === 'ativo').length,
      F: alunos.filter(a => a.genero === 'F' && a.status === 'ativo').length,
      Outro: alunos.filter(a => a.genero === 'Outro' && a.status === 'ativo').length,
    };

    // Por faixa etária
    const getAge = (dob: string) => {
      const birth = new Date(dob);
      let age = now.getFullYear() - birth.getFullYear();
      if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age--;
      return age;
    };
    const alunosComIdade = alunos.filter(a => a.data_nascimento && a.status === 'ativo');
    const faixas = [
      { label: '1-6 anos', min: 1, max: 6 },
      { label: '7-10 anos', min: 7, max: 10 },
      { label: '11-14 anos', min: 11, max: 14 },
      { label: '15+ anos', min: 15, max: 200 },
    ].map(f => ({
      ...f,
      total: alunosComIdade.filter(a => {
        const age = getAge(a.data_nascimento!);
        return age >= f.min && age <= f.max;
      }).length,
    }));

    // Desempenho
    const desempenho = (() => {
      const alunosAtivos = alunos.filter(a => a.status === 'ativo');
      const result = { uti: 0, estavel: 0, bom: 0, otimo: 0 };
      alunosAtivos.forEach(a => {
        const ap = presencas.filter(p => p.aluno_id === a.id);
        if (ap.length === 0) { result.estavel++; return; }
        const perc = (ap.filter(p => p.presente).length / ap.length) * 100;
        if (perc < 50) result.uti++;
        else if (perc < 70) result.estavel++;
        else if (perc < 90) result.bom++;
        else result.otimo++;
      });
      return result;
    })();

    return {
      ativos, trancados, cancelados, total, renovacoes,
      turmasAbertasCount, alunosPorTurma, turmasFinalizando, turmasSemPresenca,
      faltasPerc, avgLifetime, churn, porCurso, porGenero, faixas, desempenho,
    };
  }, [alunos, turmas, turmaAlunos, presencas, cursos, livros]);

  const loading = loadingAlunos || loadingTurmas;

  const hiddenForProfessor = new Set(['Trancados', 'Cancelados', 'Renovações', 'Lifetime (meses)', 'Churn Mensal']);

  const kpiCards = [
    { label: isProfessorOnly ? 'Meus Alunos' : 'Alunos Ativos', value: stats.ativos, icon: Users, color: 'text-emerald-500' },
    { label: 'Trancados', value: `${stats.trancados} (${stats.total > 0 ? ((stats.trancados / stats.total) * 100).toFixed(0) : 0}%)`, icon: Lock, color: 'text-amber-500' },
    { label: 'Cancelados', value: `${stats.cancelados} (${stats.total > 0 ? ((stats.cancelados / stats.total) * 100).toFixed(0) : 0}%)`, icon: UserX, color: 'text-red-500' },
    { label: 'Faltas', value: `${stats.faltasPerc}%`, icon: CalendarX, color: 'text-orange-500' },
    { label: 'Renovações', value: stats.renovacoes, icon: RefreshCw, color: 'text-blue-500' },
    { label: 'Turmas Abertas', value: stats.turmasAbertasCount, icon: BookOpen, color: 'text-indigo-500' },
    { label: 'Média Alunos/Turma', value: stats.alunosPorTurma, icon: Users, color: 'text-violet-500' },
    { label: 'Turmas Finalizando', value: stats.turmasFinalizando, icon: Clock, color: 'text-yellow-500' },
    { label: 'Turmas s/ Presença', value: stats.turmasSemPresenca, icon: AlertTriangle, color: 'text-red-400' },
    { label: 'Lifetime (meses)', value: stats.avgLifetime, icon: TrendingDown, color: 'text-cyan-500' },
    { label: 'Churn Mensal', value: `${stats.churn}%`, icon: TrendingDown, color: 'text-rose-500' },
  ].filter(kpi => !isProfessorOnly || !hiddenForProfessor.has(kpi.label));

  const desempenhoItems = [
    { label: 'UTI', value: stats.desempenho.uti, color: 'bg-red-500' },
    { label: 'Estável', value: stats.desempenho.estavel, color: 'bg-amber-500' },
    { label: 'Bom', value: stats.desempenho.bom, color: 'bg-blue-500' },
    { label: 'Ótimo', value: stats.desempenho.otimo, color: 'bg-emerald-500' },
  ];

  return (
    <PedagogicoLayout>
      <div className="space-y-6">
         <div className="flex items-center justify-between flex-wrap gap-4">
          <h1 className="text-2xl font-bold text-foreground">Dashboard Pedagógico</h1>
           <div className="flex items-center gap-2 flex-wrap">
              {!isProfessorOnly && (
                <>
                  <Button variant="outline" size="sm" onClick={() => setShowTransferDialog(true)}>
                    <ArrowRightLeft className="h-4 w-4 mr-2" />
                    Mudar Aluno de Turma
                  </Button>
                  <AdminFilters escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter} regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter} />
                </>
              )}
            </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 11 }).map((_, i) => (
              <Card key={i}><CardContent className="p-4"><div className="h-16 animate-pulse bg-muted rounded" /></CardContent></Card>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {kpiCards.map((kpi) => (
                <Card key={kpi.label} className="cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all" onClick={() => setActiveCard(kpi.label)}>
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className={`p-2 rounded-lg bg-muted ${kpi.color}`}>
                      <kpi.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{kpi.label}</p>
                      <p className="text-xl font-bold text-foreground">{kpi.value}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Desempenho — FIRST */}
              <Card className="md:col-span-2 lg:col-span-3">
                <CardHeader className="pb-2"><CardTitle className="text-sm">Desempenho Geral</CardTitle></CardHeader>
                <CardContent>
                  <div className="flex gap-4 flex-wrap">
                    {desempenhoItems.map((d) => (
                      <div key={d.label} className="flex items-center gap-2 bg-muted rounded-lg px-4 py-3">
                        <div className={`w-3 h-3 rounded-full ${d.color}`} />
                        <div>
                          <p className="text-xs text-muted-foreground">{d.label}</p>
                          <p className="text-lg font-bold text-foreground">{d.value}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    UTI: &lt;50% presença | Estável: 50-70% | Bom: 70-90% | Ótimo: &gt;90%
                  </p>
                </CardContent>
              </Card>

              {/* Por Curso */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Alunos por Curso</CardTitle></CardHeader>
                <CardContent>
                  <ModernProgressList
                    items={stats.porCurso.map(c => ({
                      id: c.nome,
                      label: c.nome,
                      value: c.total,
                      percentage: stats.ativos > 0 ? (c.total / stats.ativos) * 100 : 0,
                    }))}
                    emptyMessage="Nenhum curso encontrado"
                  />
                </CardContent>
              </Card>

              {/* Por Gênero */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Alunos por Gênero</CardTitle></CardHeader>
                <CardContent>
                  <ModernProgressList
                    items={[
                      { id: 'M', label: 'Masculino', value: stats.porGenero.M, percentage: stats.ativos > 0 ? (stats.porGenero.M / stats.ativos) * 100 : 0 },
                      { id: 'F', label: 'Feminino', value: stats.porGenero.F, percentage: stats.ativos > 0 ? (stats.porGenero.F / stats.ativos) * 100 : 0 },
                      { id: 'Outro', label: 'Outro', value: stats.porGenero.Outro, percentage: stats.ativos > 0 ? (stats.porGenero.Outro / stats.ativos) * 100 : 0 },
                    ]}
                    emptyMessage="Nenhum dado de gênero"
                  />
                </CardContent>
              </Card>

              {/* Por Faixa Etária */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Alunos por Faixa Etária</CardTitle></CardHeader>
                <CardContent>
                  <ModernProgressList
                    items={stats.faixas.map(f => ({
                      id: f.label,
                      label: f.label,
                      value: f.total,
                      percentage: stats.ativos > 0 ? (f.total / stats.ativos) * 100 : 0,
                    }))}
                    emptyMessage="Nenhum dado de faixa etária"
                  />
                </CardContent>
              </Card>
            </div>
          </>
        )}

        <CardDetailDialog
          open={!!activeCard}
          onOpenChange={(open) => { if (!open) setActiveCard(null); }}
          cardType={activeCard || ''}
          alunos={alunos}
          turmas={turmas}
          turmaAlunos={turmaAlunos}
          presencas={presencas}
          livros={livros}
          cursos={cursos}
          profiles={profiles}
        />

        <TransferAlunoDialog
          open={showTransferDialog}
          onOpenChange={setShowTransferDialog}
          alunos={alunos}
          turmas={turmas}
          turmaAlunos={turmaAlunos}
          addAlunoToTurma={addAlunoToTurma}
          removeAlunoFromTurma={removeAlunoFromTurma}
        />
      </div>
    </PedagogicoLayout>
  );
}
