import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { startOfMonth, subDays, subMonths, isAfter, parseISO, startOfDay, endOfDay, isWithinInterval, isBefore } from 'date-fns';
import { isTestSchool } from '@/lib/testSchoolUtils';

export type TrendDirection = 'up' | 'down' | 'same' | 'new';

export interface ConsultorRankingItem {
  consultor_id: string;
  consultor_nome: string;
  avatar_url: string | null;
  escola_nome: string | null;
  count: number;
  posicao: number;
  percentual: number;
  trend: TrendDirection;
  posicaoAnterior: number | null;
  variacaoPosicao: number;
}

export interface ConsultorRankingData {
  ranking: ConsultorRankingItem[];
  total: number;
  loading: boolean;
  error: string | null;
}

interface Consultor {
  user_id: string;
  nome: string;
  avatar_url: string | null;
  escola_nome: string | null;
}

interface Escola {
  id: string;
  nome: string;
}

interface Matricula {
  consultor_id: string | null;
  data_matricula: string;
  escola_id: string;
}

const calculateRankingFromMatriculas = (
  consultores: Consultor[],
  matriculas: Matricula[]
) => {
  // Only count matriculas with assigned consultant
  const countByConsultor = matriculas
    .filter(m => m.consultor_id)
    .reduce((acc, m) => {
      acc[m.consultor_id!] = (acc[m.consultor_id!] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

  const totalCount = Object.values(countByConsultor).reduce((sum, count) => sum + count, 0);

  // Create a map of consultor names
  const consultorMap = new Map(consultores.map(c => [c.user_id, c]));

  return Object.entries(countByConsultor)
    .filter(([consultor_id]) => consultorMap.has(consultor_id))
    .map(([consultor_id, count]) => {
      const consultor = consultorMap.get(consultor_id)!;
      return {
        consultor_id,
        consultor_nome: consultor.nome,
        avatar_url: consultor?.avatar_url || null,
        escola_nome: consultor?.escola_nome || null,
        count,
        percentual: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
      };
    })
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item, index) => ({
      ...item,
      posicao: index + 1,
    }));
};

const filterMatriculasByPeriod = (
  matriculas: Matricula[],
  periodo: string,
  isPrevious: boolean = false
) => {
  const now = new Date();

  // Handle specific month filter: "month:YYYY-MM"
  if (periodo.startsWith('month:')) {
    const [yearStr, monthStr] = periodo.replace('month:', '').split('-');
    const year = parseInt(yearStr);
    const month = parseInt(monthStr) - 1;
    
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

export const useRankingConsultores = (periodo: string = 'all', hideTestSchools: boolean = false) => {
  const [consultores, setConsultores] = useState<Consultor[]>([]);
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [matriculas, setMatriculas] = useState<Matricula[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    setError(null);

    try {
      // Fetch active profiles (consultants)
      const { data: profilesData, error: profilesError } = await supabase
        .rpc('get_profiles_for_ranking');

      if (profilesError) throw profilesError;

      // Fetch usuario_escolas to map consultors to schools
      const { data: usuarioEscolasData } = await supabase
        .from('usuario_escolas')
        .select('user_id, escola_id');

      // Fetch active schools
      const { data: escolasData, error: escolasError } = await supabase
        .from('escolas')
        .select('id, nome')
        .eq('ativa', true);

      if (escolasError) throw escolasError;

      // Build escola map for consultors
      const escolaNameMap = new Map((escolasData || []).map(e => [e.id, e.nome]));
      const userEscolaMap = new Map<string, string>();
      (usuarioEscolasData || []).forEach(ue => {
        if (!userEscolaMap.has(ue.user_id)) {
          userEscolaMap.set(ue.user_id, escolaNameMap.get(ue.escola_id) || '');
        }
      });

      const consultoresWithEscola = (profilesData || []).map(p => ({
        ...p,
        escola_nome: userEscolaMap.get(p.user_id) || null,
      }));

      // Fetch all enrollments with consultant assignment (include escola_id)
      const { data: matriculasData, error: matriculasError } = await supabase
        .from('matriculas_ranking' as any)
        .select('consultor_id, data_matricula, escola_id');

      if (matriculasError) throw matriculasError;

      setConsultores(consultoresWithEscola);
      setEscolas(escolasData || []);
      setMatriculas((matriculasData as any as Matricula[]) || []);
    } catch (err) {
      console.error('Erro ao buscar dados do ranking de consultores:', err);
      setError('Erro ao carregar o ranking. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(true);

    // Setup realtime for updates
    const channel = supabase
      .channel('ranking-consultores-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matriculas',
        },
        () => {
          console.log('Ranking Consultores: Nova atualização recebida');
          fetchData(false);
        }
      )
      .subscribe((status) => {
        console.log('Ranking Consultores realtime status:', status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchData]);

  const { ranking, total, todayCount } = useMemo(() => {
    if (consultores.length === 0) {
      return { ranking: [], total: 0, todayCount: 0 };
    }

    // Filter out matriculas from test schools if needed
    let filteredMatriculas = matriculas;
    
    if (hideTestSchools) {
      const testSchoolIds = escolas
        .filter(e => isTestSchool(e.nome))
        .map(e => e.id);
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
    const currentRanking = calculateRankingFromMatriculas(consultores, currentMatriculas);

    // Filter for previous period
    const previousMatriculas = filterMatriculasByPeriod(filteredMatriculas, periodo, true);
    const previousRanking = calculateRankingFromMatriculas(consultores, previousMatriculas);

    // Create map of previous positions
    const previousPositions = new Map<string, number>();
    previousRanking.forEach(item => {
      previousPositions.set(item.consultor_id, item.posicao);
    });

    // Total includes all matriculas (including placeholders without consultor)
    const totalCount = currentMatriculas.length;

    // Add trend information
    const rankingWithTrend: ConsultorRankingItem[] = currentRanking.map(item => {
      const posicaoAnterior = previousPositions.get(item.consultor_id) ?? null;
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
  }, [consultores, escolas, matriculas, periodo, hideTestSchools]);

  return { ranking, total, todayCount, loading, error, refetch: fetchData };
};
