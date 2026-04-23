import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { startOfMonth, subDays, subMonths, isAfter, parseISO, startOfDay, endOfDay, isWithinInterval, isBefore } from 'date-fns';
import { isTestSchool } from '@/lib/testSchoolUtils';

export type TrendDirection = 'up' | 'down' | 'same' | 'new';

export interface RankingItem {
  escola_id: string;
  escola_nome: string;
  count: number;
  posicao: number;
  percentual: number;
  trend: TrendDirection;
  posicaoAnterior: number | null;
  variacaoPosicao: number;
}

export interface RankingData {
  ranking: RankingItem[];
  total: number;
  loading: boolean;
  error: string | null;
}

const calculateRankingFromMatriculas = (
  escolas: { id: string; nome: string }[],
  matriculas: { escola_id: string; data_matricula: string }[]
) => {
  const countByEscola = matriculas.reduce((acc, m) => {
    acc[m.escola_id] = (acc[m.escola_id] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const totalCount = Object.values(countByEscola).reduce((sum, count) => sum + count, 0);

  return escolas
    .map(escola => ({
      escola_id: escola.id,
      escola_nome: escola.nome,
      count: countByEscola[escola.id] || 0,
      percentual: totalCount > 0 ? Math.round(((countByEscola[escola.id] || 0) / totalCount) * 100) : 0,
    }))
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item, index) => ({
      ...item,
      posicao: index + 1,
    }));
};

const filterMatriculasByPeriod = (
  matriculas: { escola_id: string; data_matricula: string }[],
  periodo: string,
  isPrevious: boolean = false
) => {
  const now = new Date();

  // Handle specific month filter: "month:YYYY-MM"
  if (periodo.startsWith('month:')) {
    const [yearStr, monthStr] = periodo.replace('month:', '').split('-');
    const year = parseInt(yearStr);
    const month = parseInt(monthStr) - 1; // 0-indexed
    
    if (isPrevious) {
      const prevDate = new Date(year, month - 1, 1);
      const prevStart = startOfMonth(prevDate);
      const prevEnd = startOfMonth(new Date(year, month, 1));
      return matriculas.filter(m => {
        const date = parseISO(m.data_matricula);
        return (isAfter(date, prevStart) || date.getTime() === prevStart.getTime()) && 
               isBefore(date, prevEnd);
      });
    }
    const monthStart = startOfMonth(new Date(year, month, 1));
    const monthEnd = startOfMonth(new Date(year, month + 1, 1));
    return matriculas.filter(m => {
      const date = parseISO(m.data_matricula);
      return (isAfter(date, monthStart) || date.getTime() === monthStart.getTime()) && 
             isBefore(date, monthEnd);
    });
  }

  if (periodo === 'thisMonth') {
    if (isPrevious) {
      const prevMonthStart = startOfMonth(subMonths(now, 1));
      const currentMonthStart = startOfMonth(now);
      return matriculas.filter(m => {
        const date = parseISO(m.data_matricula);
        return (isAfter(date, prevMonthStart) || date.getTime() === prevMonthStart.getTime()) && 
               isBefore(date, currentMonthStart);
      });
    }
    const monthStart = startOfMonth(now);
    return matriculas.filter(m => 
      isAfter(parseISO(m.data_matricula), monthStart) || 
      parseISO(m.data_matricula).getTime() === monthStart.getTime()
    );
  }
  
  if (periodo === 'last30') {
    if (isPrevious) {
      const sixtyDaysAgo = subDays(now, 60);
      const thirtyDaysAgo = subDays(now, 30);
      return matriculas.filter(m => {
        const date = parseISO(m.data_matricula);
        return isAfter(date, sixtyDaysAgo) && isBefore(date, thirtyDaysAgo);
      });
    }
    const thirtyDaysAgo = subDays(now, 30);
    return matriculas.filter(m => isAfter(parseISO(m.data_matricula), thirtyDaysAgo));
  }
  
  if (periodo === 'last7') {
    if (isPrevious) {
      const fourteenDaysAgo = subDays(now, 14);
      const sevenDaysAgo = subDays(now, 7);
      return matriculas.filter(m => {
        const date = parseISO(m.data_matricula);
        return isAfter(date, fourteenDaysAgo) && isBefore(date, sevenDaysAgo);
      });
    }
    const sevenDaysAgo = subDays(now, 7);
    return matriculas.filter(m => isAfter(parseISO(m.data_matricula), sevenDaysAgo));
  }

  // 'all' - compare current month vs previous month
  if (isPrevious) {
    const prevMonthStart = startOfMonth(subMonths(now, 1));
    const currentMonthStart = startOfMonth(now);
    return matriculas.filter(m => {
      const date = parseISO(m.data_matricula);
      return (isAfter(date, prevMonthStart) || date.getTime() === prevMonthStart.getTime()) && 
             isBefore(date, currentMonthStart);
    });
  }
  return matriculas;
};

export const useRankingPublico = (periodo: string = 'all', hideTestSchools: boolean = false) => {
  const [escolas, setEscolas] = useState<{ id: string; nome: string }[]>([]);
  const [matriculas, setMatriculas] = useState<{ escola_id: string; data_matricula: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    setError(null);

    try {
      // Buscar escolas ativas
      const { data: escolasData, error: escolasError } = await supabase
        .from('escolas')
        .select('id, nome')
        .eq('ativa', true)
        .order('nome');

      if (escolasError) throw escolasError;

      // Buscar todas as matrículas
      const { data: matriculasData, error: matriculasError } = await supabase
        .from('matriculas_ranking' as any)
        .select('escola_id, data_matricula');

      if (matriculasError) throw matriculasError;

      setEscolas(escolasData || []);
      setMatriculas((matriculasData as any as { escola_id: string; data_matricula: string }[]) || []);
    } catch (err) {
      console.error('Erro ao buscar dados do ranking:', err);
      setError('Erro ao carregar o ranking. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(true);

    // Configurar realtime para atualizações
    const channel = supabase
      .channel('ranking-public-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matriculas',
        },
        () => {
          console.log('Ranking: Nova atualização recebida');
          fetchData(false);
        }
      )
      .subscribe((status) => {
        console.log('Ranking realtime status:', status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchData]);

  const { ranking, total, todayCount } = useMemo(() => {
    if (escolas.length === 0) {
      return { ranking: [], total: 0, todayCount: 0 };
    }

    // Filter out test schools if needed
    let filteredEscolas = escolas;
    let filteredMatriculas = matriculas;
    
    if (hideTestSchools) {
      const testSchoolIds = escolas
        .filter(e => isTestSchool(e.nome))
        .map(e => e.id);
      filteredEscolas = escolas.filter(e => !isTestSchool(e.nome));
      filteredMatriculas = matriculas.filter(m => !testSchoolIds.includes(m.escola_id));
    }

    // Calculate today's enrollments (using filtered matriculas)
    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    
    const todayMatriculas = filteredMatriculas.filter(m => {
      const date = parseISO(m.data_matricula);
      return isWithinInterval(date, { start: todayStart, end: todayEnd });
    });
    const todayCount = todayMatriculas.length;

    // Filter for current period (using filtered data)
    const currentMatriculas = filterMatriculasByPeriod(filteredMatriculas, periodo, false);
    const currentRanking = calculateRankingFromMatriculas(filteredEscolas, currentMatriculas);

    // Filter for previous period
    const previousMatriculas = filterMatriculasByPeriod(filteredMatriculas, periodo, true);
    const previousRanking = calculateRankingFromMatriculas(filteredEscolas, previousMatriculas);

    // Create map of previous positions
    const previousPositions = new Map<string, number>();
    previousRanking.forEach(item => {
      previousPositions.set(item.escola_id, item.posicao);
    });

    // Calculate total
    const totalCount = currentRanking.reduce((sum, item) => sum + item.count, 0);

    // Add trend information
    const rankingWithTrend: RankingItem[] = currentRanking.map(item => {
      const posicaoAnterior = previousPositions.get(item.escola_id) ?? null;
      let trend: TrendDirection = 'same';
      let variacaoPosicao = 0;

      if (posicaoAnterior === null) {
        trend = 'new';
      } else if (posicaoAnterior > item.posicao) {
        trend = 'up';
        variacaoPosicao = posicaoAnterior - item.posicao;
      } else if (posicaoAnterior < item.posicao) {
        trend = 'down';
        variacaoPosicao = item.posicao - posicaoAnterior;
      }

      return {
        ...item,
        trend,
        posicaoAnterior,
        variacaoPosicao,
      };
    });

    return { ranking: rankingWithTrend, total: totalCount, todayCount };
  }, [escolas, matriculas, periodo, hideTestSchools]);

  return { ranking, total, todayCount, loading, error, refetch: fetchData };
};
