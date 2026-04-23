import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { GraduationCap, TrendingUp, Calendar, School, Clock, MapPinned } from 'lucide-react';
import { EscolaSelectorCTA } from '@/components/EscolaSelectorCTA';
import { MatricloudLayout } from '@/components/layout/MatricloudLayout';
import { StatsCard } from '@/components/dashboard/StatsCard';
import { MatriculasChart } from '@/components/dashboard/MatriculasChart';
import { EscolasChart } from '@/components/dashboard/EscolasChart';
import { ConsultoresChart } from '@/components/dashboard/ConsultoresChart';
import { LivrosChart } from '@/components/dashboard/LivrosChart';
import { RecentMatriculas } from '@/components/dashboard/RecentMatriculas';
import { QuickEnrollButton } from '@/components/dashboard/QuickEnrollButton';
import { MetaProgressCard } from '@/components/dashboard/MetaProgressCard';
import { MetaProjectionChart } from '@/components/dashboard/MetaProjectionChart';
import { DashboardFilters, DateRange } from '@/components/dashboard/DashboardFilters';
import { SalesStatsCards } from '@/components/dashboard/SalesStatsCards';
import { SalesEvolutionChart } from '@/components/dashboard/SalesEvolutionChart';
import { BooksProfitChart } from '@/components/dashboard/BooksProfitChart';
import { DiscountsSummaryCard } from '@/components/dashboard/DiscountsSummaryCard';
import { RevenueBreakdownCard } from '@/components/dashboard/RevenueBreakdownCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useMatriculas } from '@/hooks/useMatriculas';
import { useEscolas } from '@/hooks/useEscolas';
import { useLivros } from '@/hooks/useLivros';
import { useSalesStats } from '@/hooks/useSalesStats';
import { isTestSchool } from '@/lib/testSchoolUtils';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';

type ComparisonMode = 'escola' | 'estado' | 'regiao';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, loading, isAdmin, isFranqueado, isConsultor, isApproved, escolaIds, profile, dataLoaded } = useAuth();
  const { hasPermissao } = useEscolaModulos();
  const showProfitInfo = isAdmin || hasPermissao('info_confidencial');
  const showFaturamento = isAdmin || isFranqueado || hasPermissao('ver_faturamento');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [dateRange, setDateRange] = useState<DateRange>({ from: undefined, to: undefined });
  const [escolaFilters, setEscolaFilters] = useState<string[]>([]);
  const [livroFilters, setLivroFilters] = useState<string[]>([]);
  const [regionFilters, setRegionFilters] = useState<string[]>([]);
  const [stateFilters, setStateFilters] = useState<string[]>([]);
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('escola');
  const [hideTestSchools, setHideTestSchools] = useState(false);

  const escolaIdForQuery = isAdmin
    ? escolaFilters.length === 1
      ? escolaFilters[0]
      : undefined
    : undefined;

  const escolaIdsForQuery = isAdmin
    ? escolaFilters.length > 1
      ? escolaFilters
      : undefined
    : escolaIds;

  const { matriculas, stats, registrarMatriculaIndividual } = useMatriculas(escolaIdForQuery, escolaIdsForQuery);
  const { escolas } = useEscolas();
  const { livros } = useLivros();
  const livrosPrecos: { livro_id: string; preco_venda: number }[] = [];

  const escolasVisiveis = useMemo(
    () => (isFranqueado && !isAdmin ? escolas.filter((e) => escolaIds.includes(e.id)) : escolas),
    [escolas, escolaIds, isFranqueado, isAdmin]
  );

  const escolaMapById = useMemo(() => new Map(escolas.map((escola) => [escola.id, escola])), [escolas]);

  const visibleSchoolIds = useMemo(() => {
    let currentEscolas = escolas;

    if (hideTestSchools) {
      currentEscolas = currentEscolas.filter((e) => !isTestSchool(e.nome));
    }

    if (regionFilters.length > 0) {
      currentEscolas = currentEscolas.filter((e) => e.regiao && regionFilters.includes(e.regiao));
    }

    if (stateFilters.length > 0) {
      currentEscolas = currentEscolas.filter((e) => e.estado && stateFilters.includes(e.estado));
    }

    if (escolaFilters.length > 0) {
      currentEscolas = currentEscolas.filter((e) => escolaFilters.includes(e.id));
    }

    return new Set(currentEscolas.map((e) => e.id));
  }, [escolas, hideTestSchools, regionFilters, stateFilters, escolaFilters]);

  const buildBaseStats = (baseMatriculas: typeof matriculas) => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfMonthStr = `${startOfMonth.getFullYear()}-${pad(startOfMonth.getMonth() + 1)}-${pad(startOfMonth.getDate())}`;
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    const startOfWeekStr = `${startOfWeek.getFullYear()}-${pad(startOfWeek.getMonth() + 1)}-${pad(startOfWeek.getDate())}`;

    const thisMonth = baseMatriculas.filter((m) => m.data_matricula >= startOfMonthStr).length;
    const thisWeek = baseMatriculas.filter((m) => m.data_matricula >= startOfWeekStr).length;
    const today = baseMatriculas.filter((m) => m.data_matricula === todayStr).length;

    const byEscola = Array.from(
      baseMatriculas.reduce((acc, matricula) => {
        const current = acc.get(matricula.escola_id) || { escola_nome: matricula.escola_nome || 'Desconhecida', count: 0 };
        acc.set(matricula.escola_id, { ...current, count: current.count + 1 });
        return acc;
      }, new Map<string, { escola_nome: string; count: number }>())
    ).map(([escola_id, value]) => ({ escola_id, ...value }));

    const byLivro = Array.from(
      baseMatriculas.reduce((acc, matricula) => {
        if (!matricula.livro_id) return acc;
        const livroInfo = livros.find((livro) => livro.id === matricula.livro_id);
        const current = acc.get(matricula.livro_id) || { livro_nome: livroInfo?.nome || 'Desconhecido', count: 0 };
        acc.set(matricula.livro_id, { ...current, count: current.count + 1 });
        return acc;
      }, new Map<string, { livro_nome: string; count: number }>())
    ).map(([livro_id, value]) => ({ livro_id, ...value }));

    const byConsultor = Array.from(
      baseMatriculas.reduce((acc, matricula) => {
        const current = acc.get(matricula.registrado_por) || { consultor_nome: matricula.registrador_nome || 'Desconhecido', count: 0 };
        acc.set(matricula.registrado_por, { ...current, count: current.count + 1 });
        return acc;
      }, new Map<string, { consultor_nome: string; count: number }>())
    )
      .map(([user_id, value]) => ({ user_id, ...value }))
      .sort((a, b) => b.count - a.count);

    const monthMap = new Map<string, number>();
    for (let i = 5; i >= 0; i -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      monthMap.set(key, 0);
    }
    baseMatriculas.forEach((matricula) => {
      const key = new Date(matricula.data_matricula).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
      if (monthMap.has(key)) {
        monthMap.set(key, (monthMap.get(key) || 0) + 1);
      }
    });
    const byMonth = Array.from(monthMap.entries()).map(([month, count]) => ({ month, count }));

    return {
      total: baseMatriculas.length,
      thisMonth,
      thisWeek,
      today,
      byEscola,
      byLivro,
      byConsultor,
      byMonth,
    };
  };

  const filteredData = useMemo(() => {
    let baseMatriculas = matriculas;

    if (hideTestSchools) {
      const testSchoolIds = escolas.filter((e) => isTestSchool(e.nome)).map((e) => e.id);
      baseMatriculas = baseMatriculas.filter((m) => !testSchoolIds.includes(m.escola_id));
    }

    if (regionFilters.length > 0 || stateFilters.length > 0 || escolaFilters.length > 0) {
      baseMatriculas = baseMatriculas.filter((m) => visibleSchoolIds.has(m.escola_id));
    }

    if (livroFilters.length > 0) {
      baseMatriculas = baseMatriculas.filter((m) => m.livro_id && livroFilters.includes(m.livro_id));
    }

    if (periodFilter === 'all' && livroFilters.length === 0 && regionFilters.length === 0 && stateFilters.length === 0 && escolaFilters.length === 0 && !hideTestSchools) {
      return { matriculas: baseMatriculas, stats: buildBaseStats(baseMatriculas) };
    }

    if (periodFilter === 'all') {
      return { matriculas: baseMatriculas, stats: buildBaseStats(baseMatriculas) };
    }

    let cutoffDate: Date;
    let endDate: Date | undefined;

    if (periodFilter === 'custom') {
      if (!dateRange.from) {
        return { matriculas: baseMatriculas, stats: buildBaseStats(baseMatriculas) };
      }
      cutoffDate = dateRange.from;
      endDate = dateRange.to;
    } else {
      const days = parseInt(periodFilter, 10);
      cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);
    }

    const filteredMatriculas = baseMatriculas.filter((m) => {
      const date = new Date(m.data_matricula);
      if (endDate) return date >= cutoffDate && date <= endDate;
      return date >= cutoffDate;
    });

    return {
      matriculas: filteredMatriculas,
      stats: buildBaseStats(filteredMatriculas),
    };
  }, [matriculas, hideTestSchools, escolas, regionFilters, stateFilters, escolaFilters, livroFilters, periodFilter, dateRange, visibleSchoolIds, livros]);

  const byLivroAll = useMemo(() => buildBaseStats(filteredData.matriculas).byLivro, [filteredData.matriculas, livros]);

  const comparisonData = useMemo(() => {
    const source = filteredData.matriculas;

    if (comparisonMode === 'regiao') {
      const grouped = new Map<string, number>();
      source.forEach((item) => {
        const regiao = escolaMapById.get(item.escola_id)?.regiao || 'Sem região';
        grouped.set(regiao, (grouped.get(regiao) || 0) + 1);
      });
      return Array.from(grouped.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);
    }

    if (comparisonMode === 'estado') {
      const grouped = new Map<string, number>();
      source.forEach((item) => {
        const estado = escolaMapById.get(item.escola_id)?.estado || 'Sem UF';
        grouped.set(estado, (grouped.get(estado) || 0) + 1);
      });
      return Array.from(grouped.entries())
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);
    }

    return filteredData.stats.byEscola.map((item) => ({ label: item.escola_nome, count: item.count }));
  }, [comparisonMode, filteredData.matriculas, filteredData.stats.byEscola, escolaMapById]);

  const salesStats = useSalesStats({
    matriculas: filteredData.matriculas.map((m) => ({
      id: m.id,
      escola_id: m.escola_id,
      escola_nome: m.escola_nome,
      livro_id: m.livro_id,
      data_matricula: m.data_matricula,
      preco_final: m.preco_final ?? null,
      preco_original: m.preco_original ?? null,
      desconto_tipo: m.desconto_tipo ?? null,
      desconto_valor: m.desconto_valor ?? null,
      taxa_matricula: m.taxa_matricula ?? null,
      mensalidade: m.mensalidade ?? null,
    })),
    livrosPrecos,
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  if (loading || !dataLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isApproved) {
    return (
      <MatricloudLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Card className="max-w-md text-center">
              <CardHeader>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                  <Clock className="h-8 w-8 text-muted-foreground" />
                </div>
                <CardTitle className="text-xl">Aguardando Aprovação</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground">
                  Olá, <span className="font-medium">{profile?.nome}</span>! Sua conta foi criada com sucesso.
                </p>
                <p className="text-muted-foreground">
                  Um administrador precisa aprovar seu acesso antes que você possa visualizar os dados do dashboard.
                </p>
                <p className="text-sm text-muted-foreground">
                  Por favor, aguarde ou entre em contato com o administrador da sua escola.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </MatricloudLayout>
    );
  }

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        <motion.div
          className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-between"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div>
            <motion.h1
              className="text-2xl sm:text-3xl font-bold"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              {(() => {
                const hour = new Date().getHours();
                const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
                const firstName = profile?.nome?.split(' ')[0] || '';
                return `${greeting}, ${firstName}`;
              })()}
            </motion.h1>
          </div>
          <QuickEnrollButton
            escolas={escolasVisiveis}
            livros={livros}
            onEnroll={registrarMatriculaIndividual}
            userEscolaIds={escolaIds}
            showProfitInfo={showProfitInfo}
          />
        </motion.div>

        {isFranqueado && !isAdmin && escolasVisiveis.length > 1 && (
          <EscolaSelectorCTA
            escolas={escolasVisiveis}
            selectedId={escolaFilters.length === 1 ? escolaFilters[0] : 'all'}
            onSelect={(id) => setEscolaFilters(id === 'all' ? [] : [id])}
          />
        )}

        <DashboardFilters
          period={periodFilter}
          onPeriodChange={setPeriodFilter}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          escolaIds={escolaFilters}
          onEscolasChange={setEscolaFilters}
          escolas={escolasVisiveis}
          showEscolaFilter={isAdmin || escolaIds.length > 1}
          livroIds={livroFilters}
          onLivrosChange={setLivroFilters}
          livros={livros}
          hideTestSchools={hideTestSchools}
          onHideTestSchoolsChange={setHideTestSchools}
          showTestSchoolToggle={isAdmin}
          regionIds={regionFilters}
          onRegionsChange={setRegionFilters}
          stateIds={stateFilters}
          onStatesChange={setStateFilters}
          showGeographicFilters={isAdmin}
          comparisonMode={comparisonMode}
          onComparisonModeChange={setComparisonMode}
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard title="Total de Matrículas" value={filteredData.stats.total} icon={<GraduationCap className="h-6 w-6" />} gradient="primary" description={periodFilter === 'all' ? 'Desde o início' : 'No período selecionado'} index={0} />
          <StatsCard title="Este Mês" value={filteredData.stats.thisMonth} icon={<Calendar className="h-6 w-6" />} gradient="accent" description="Matrículas do mês atual" index={1} />
          <StatsCard title="Esta Semana" value={filteredData.stats.thisWeek} icon={<TrendingUp className="h-6 w-6" />} gradient="info" description="Matrículas da semana" index={2} />
          <StatsCard title="Hoje" value={filteredData.stats.today} icon={<School className="h-6 w-6" />} gradient="success" description="Matrículas de hoje" index={3} />
        </div>

        {showProfitInfo && showFaturamento && <SalesStatsCards stats={salesStats} />}
        {showProfitInfo && showFaturamento && <RevenueBreakdownCard stats={salesStats} showProfitInfo={showProfitInfo} />}

        {showProfitInfo && showFaturamento && (
          <div className="hidden sm:grid gap-6 lg:grid-cols-2">
            <SalesEvolutionChart stats={salesStats} />
            <BooksProfitChart stats={salesStats} />
          </div>
        )}

        {showProfitInfo && showFaturamento && (isAdmin || escolaIds.length > 0) && <DiscountsSummaryCard stats={salesStats} />}
        <MetaProgressCard escolaIds={escolaFilters} livroIds={livroFilters} />
        <MetaProjectionChart escolaIds={escolaFilters} livroIds={livroFilters} />

        {isAdmin && comparisonData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MapPinned className="h-5 w-5 text-primary" />
                Comparativo por {comparisonMode}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {comparisonData.slice(0, 8).map((item) => (
                  <div key={item.label} className="rounded-lg border border-border/60 bg-card px-4 py-3">
                    <p className="text-sm text-muted-foreground">{item.label}</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">{item.count}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <MatriculasChart data={filteredData.stats.byMonth} />
          <LivrosChart data={periodFilter === 'all' ? byLivroAll : filteredData.stats.byLivro} />
        </div>

        {isAdmin && filteredData.stats.byEscola.length > 0 && <EscolasChart data={filteredData.stats.byEscola} />}

        {(isAdmin || escolaIds.length > 0) && filteredData.stats.byConsultor.length > 0 && (
          <ConsultoresChart data={filteredData.stats.byConsultor} />
        )}

        <RecentMatriculas matriculas={filteredData.matriculas} />
      </div>
    </MatricloudLayout>
  );
}
