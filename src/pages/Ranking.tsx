import { useState, useCallback, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Users, Building2 } from 'lucide-react';
import { PublicHeader } from '@/components/ranking/PublicHeader';
import { RankingPodium } from '@/components/ranking/RankingPodium';
import { RankingTable } from '@/components/ranking/RankingTable';
import { RankingHistory } from '@/components/ranking/RankingHistory';
import { ConsultorRankingPodium } from '@/components/ranking/ConsultorRankingPodium';
import { ConsultorRankingTable } from '@/components/ranking/ConsultorRankingTable';
import { FiveCard } from '@/components/ranking/FiveCard';


import { useRankingPublico } from '@/hooks/useRankingPublico';
import { useRankingConsultores } from '@/hooks/useRankingConsultores';
import { useCelebrationBroadcast, CelebrationEvent } from '@/hooks/useCelebrationBroadcast';
import { playDynamicSound, playCelebrationSound } from '@/lib/sounds';
import { fireCelebrationConfetti } from '@/lib/confetti';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const PERIOD_OPTIONS = [
  { value: 'all', label: 'Todo o período' },
  { value: 'thisMonth', label: 'Este mês' },
  { value: 'last30', label: 'Últimos 30 dias' },
  { value: 'last7', label: 'Últimos 7 dias' },
];

export default function Ranking() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const [periodo, setPeriodo] = useState('thisMonth');
  const [activeTab, setActiveTab] = useState('escolas');
  const [hideTestSchools, setHideTestSchools] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(() => {
    const years = [];
    for (let y = currentYear; y >= currentYear - 3; y--) {
      years.push(y);
    }
    return years;
  }, [currentYear]);

  const {
    ranking: escolasRanking,
    total: escolasTotal,
    todayCount: escolasTodayCount,
    loading: escolasLoading,
    error: escolasError,
  } = useRankingPublico(periodo, hideTestSchools);

  const {
    ranking: consultoresRanking,
    total: consultoresTotal,
    todayCount: consultoresTodayCount,
    loading: consultoresLoading,
    error: consultoresError,
  } = useRankingConsultores(periodo, hideTestSchools);

  const {
    ranking: monthlyConsultoresRanking,
    total: monthlyTotal,
  } = useRankingConsultores('thisMonth', hideTestSchools);


  const handleCelebrationEvent = useCallback(async (event: CelebrationEvent) => {
    if (event.soundUrl) {
      await playDynamicSound(event.soundUrl, event.volume);
    } else {
      playCelebrationSound(event.volume);
    }
    fireCelebrationConfetti();
  }, []);

  const { connectedUsers, isConnected } = useCelebrationBroadcast({
    onCelebration: isAdmin ? () => {} : handleCelebrationEvent,
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  const isEscolasTab = activeTab === 'escolas';
  const ranking = isEscolasTab ? escolasRanking : consultoresRanking;
  const total = isEscolasTab ? escolasTotal : consultoresTotal;
  const todayCount = isEscolasTab ? escolasTodayCount : consultoresTodayCount;
  const loading = isEscolasTab ? escolasLoading : consultoresLoading;
  const error = isEscolasTab ? escolasError : consultoresError;

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">



      <PublicHeader />




      <main className="container mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">Ranking</h1>
              <p className="text-muted-foreground">
                {isEscolasTab ? 'Acompanhe o desempenho das nossas escolas' : 'Acompanhe o desempenho dos consultores'}
              </p>
            </div>

            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <Select value={periodo} onValueChange={setPeriodo}>
                  <SelectTrigger className="w-52">
                    <SelectValue placeholder="Selecione o período" />
                  </SelectTrigger>
                  <SelectContent>
                    {PERIOD_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                    <SelectItem disabled value="__separator" className="py-0 opacity-50">
                      ── Por mês ──
                    </SelectItem>
                    {MONTH_NAMES.map((name, idx) => (
                      <SelectItem key={`month-${idx}`} value={`month:${selectedYear}-${String(idx + 1).padStart(2, '0')}`}>
                        {name} {selectedYear}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {periodo.startsWith('month:') && (
                  <Select value={String(selectedYear)} onValueChange={(v) => {
                    const newYear = parseInt(v);
                    setSelectedYear(newYear);
                    // Update the periodo to the same month but different year
                    const currentMonth = periodo.split('-')[1];
                    setPeriodo(`month:${newYear}-${currentMonth}`);
                  }}>
                    <SelectTrigger className="w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {yearOptions.map((y) => (
                        <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {isConnected && connectedUsers > 0 && (
                <div className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {connectedUsers} online
                  </span>
                </div>
              )}

              {isAdmin && (
                <div className="flex items-center gap-2">
                  <Switch
                    id="hide-test-schools-ranking"
                    checked={hideTestSchools}
                    onCheckedChange={setHideTestSchools}
                  />
                  <Label
                    htmlFor="hide-test-schools-ranking"
                    className="cursor-pointer text-sm text-muted-foreground"
                  >
                    Esconder Escola Teste
                  </Label>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        <div className="mb-8">
          <FiveCard
            totalMatriculasMes={monthlyTotal}
            liderNome={monthlyConsultoresRanking[0]?.consultor_nome || ''}
            liderAvatarUrl={monthlyConsultoresRanking[0]?.avatar_url}
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-8">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="escolas" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Unidades
            </TabsTrigger>
            <TabsTrigger value="consultores" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Consultores
            </TabsTrigger>
          </TabsList>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <Card className="border-2 border-primary/30 bg-primary/5">
              <CardContent className="p-4">
                <div>
                  <p className="text-sm text-muted-foreground">Matrículas Hoje</p>
                  {loading ? (
                    <Skeleton className="h-7 w-16" />
                  ) : (
                    <motion.p
                      className="text-2xl font-bold text-primary"
                      key={todayCount}
                      initial={{ scale: 1.2 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 300 }}
                    >
                      {todayCount.toLocaleString('pt-BR')}
                    </motion.p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div>
                  <p className="text-sm text-muted-foreground">Total no período</p>
                  {loading ? <Skeleton className="h-7 w-16" /> : <p className="text-2xl font-bold">{total.toLocaleString('pt-BR')}</p>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div>
                  <p className="text-sm text-muted-foreground">Líder atual</p>
                  {loading ? (
                    <Skeleton className="h-7 w-28" />
                  ) : (
                    <p className="max-w-[220px] truncate text-lg font-bold">
                      {isEscolasTab ? escolasRanking[0]?.escola_nome || '—' : consultoresRanking[0]?.consultor_nome || '—'}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <TabsContent value="escolas" className="space-y-8">
            {error ? (
              <Card><CardContent className="p-6 text-center text-destructive">{error}</CardContent></Card>
            ) : loading ? (
              <div className="space-y-6">
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-80 w-full" />
              </div>
            ) : (
              <>
                <RankingPodium ranking={escolasRanking} />
                <RankingTable ranking={escolasRanking} />
                <RankingHistory />
              </>
            )}
          </TabsContent>

          <TabsContent value="consultores" className="space-y-8">
            {error ? (
              <Card><CardContent className="p-6 text-center text-destructive">{error}</CardContent></Card>
            ) : loading ? (
              <div className="space-y-6">
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-80 w-full" />
              </div>
            ) : (
              <>
                <ConsultorRankingPodium ranking={consultoresRanking} />
                <ConsultorRankingTable ranking={consultoresRanking} />
                <RankingHistory />
              </>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}