import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type FranqueadoCategoria = 'bronze' | 'silver' | 'black' | 'infinity';

export interface PontosLog {
  id: string;
  user_id: string;
  escola_id: string | null;
  matricula_id: string | null;
  pontos: number;
  tipo: 'matricula' | 'resgate';
  semestre: number;
  ano: number;
  created_at: string;
}

export interface PontosInfo {
  totalPontosSemestre: number;
  saldoDisponivel: number;
  categoria: FranqueadoCategoria;
  proximaCategoria: FranqueadoCategoria | null;
  pontosParaProxima: number;
  progressoCategoria: number; // 0-100
  historico: PontosLog[];
}

const CATEGORY_THRESHOLDS: { cat: FranqueadoCategoria; min: number; max: number }[] = [
  { cat: 'bronze', min: 0, max: 899 },
  { cat: 'silver', min: 900, max: 1620 },
  { cat: 'black', min: 1621, max: 3420 },
  { cat: 'infinity', min: 3421, max: Infinity },
];

export function getCategory(pts: number): FranqueadoCategoria {
  if (pts >= 3421) return 'infinity';
  if (pts >= 1621) return 'black';
  if (pts >= 900) return 'silver';
  return 'bronze';
}

export function getCategoryLabel(cat: FranqueadoCategoria): string {
  const labels: Record<FranqueadoCategoria, string> = {
    bronze: 'Bronze',
    silver: 'Silver',
    black: 'Black',
    infinity: 'Infinity',
  };
  return labels[cat];
}

export function getCategoryColors(cat: FranqueadoCategoria) {
  const colors: Record<FranqueadoCategoria, { gradient: string; text: string; accent: string; glow: string }> = {
    bronze: {
      gradient: 'from-amber-700 via-amber-600 to-yellow-700',
      text: 'text-amber-200',
      accent: 'text-amber-100',
      glow: '',
    },
    silver: {
      gradient: 'from-[#71706e] via-[#c0c0c0] to-[#71706e]',
      text: 'text-white/70',
      accent: 'text-white',
      glow: '',
    },
    black: {
      gradient: 'from-black via-gray-950 to-black',
      text: 'text-gray-400',
      accent: 'text-white',
      glow: '',
    },
    infinity: {
      gradient: 'from-black via-gray-950 to-gray-900',
      text: 'text-yellow-300/80',
      accent: 'text-yellow-200',
      glow: '',
    },
  };
  return colors[cat];
}

function getCurrentSemestre(): { semestre: number; ano: number } {
  const now = new Date();
  return {
    semestre: now.getMonth() < 6 ? 1 : 2,
    ano: now.getFullYear(),
  };
}

export function usePontos() {
  const { user, isFranqueado, escolaIds } = useAuth();
  const [pontosInfo, setPontosInfo] = useState<PontosInfo>({
    totalPontosSemestre: 0,
    saldoDisponivel: 0,
    categoria: 'bronze',
    proximaCategoria: 'silver',
    pontosParaProxima: 900,
    progressoCategoria: 0,
    historico: [],
  });
  const [loading, setLoading] = useState(true);

  const fetchPontos = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { semestre, ano } = getCurrentSemestre();

    // Instead of querying pontos_log, calculate directly from matriculas
    // Count matriculas from user's schools in current semester
    const startMonth = semestre === 1 ? 1 : 7;
    const endMonth = semestre === 1 ? 6 : 12;
    const startDate = `${ano}-${String(startMonth).padStart(2, '0')}-01`;
    const endDate = `${ano}-${String(endMonth).padStart(2, '0')}-${endMonth === 6 ? '30' : '31'}`;

    let totalMatriculas = 0;

    if (escolaIds.length > 0) {
      const { count } = await supabase
        .from('matriculas')
        .select('id', { count: 'exact', head: true })
        .in('escola_id', escolaIds)
        .gte('data_matricula', startDate)
        .lte('data_matricula', endDate);
      totalMatriculas = count || 0;
    }

    // Get resgate points spent (from pontos_log)
    const { data: resgates } = await supabase
      .from('franqueado_pontos_log')
      .select('pontos')
      .eq('user_id', user.id)
      .eq('tipo', 'resgate') as any;

    const totalResgatado = (resgates || []).reduce((sum: number, r: any) => sum + Math.abs(r.pontos), 0);

    // Get donation points received
    const { data: doacoes } = await supabase
      .from('franqueado_pontos_log')
      .select('pontos')
      .eq('user_id', user.id)
      .eq('tipo', 'doacao') as any;

    const totalDoacoes = (doacoes || []).reduce((sum: number, r: any) => sum + r.pontos, 0);

    // Get treinamento points (current semester)
    const { data: treinamentoPontos } = await supabase
      .from('franqueado_pontos_log')
      .select('pontos')
      .eq('user_id', user.id)
      .eq('tipo', 'treinamento')
      .eq('semestre', semestre)
      .eq('ano', ano) as any;

    const totalTreinamento = (treinamentoPontos || []).reduce((sum: number, r: any) => sum + r.pontos, 0);

    const totalPontosSemestre = totalMatriculas * 30;
    const saldoDisponivel = (totalMatriculas * 30) + totalDoacoes + totalTreinamento - totalResgatado;
    const categoria = getCategory(totalPontosSemestre);

    // Progress calculation
    const currentThreshold = CATEGORY_THRESHOLDS.find(t => t.cat === categoria)!;
    const nextThreshold = CATEGORY_THRESHOLDS.find(t => t.min > currentThreshold.min && categoria !== 'infinity');
    
    let progressoCategoria = 100;
    let pontosParaProxima = 0;
    let proximaCategoria: FranqueadoCategoria | null = null;

    if (nextThreshold) {
      proximaCategoria = nextThreshold.cat;
      pontosParaProxima = nextThreshold.min - totalPontosSemestre;
      const rangeStart = currentThreshold.min;
      const rangeEnd = nextThreshold.min;
      progressoCategoria = Math.min(100, Math.max(0, ((totalPontosSemestre - rangeStart) / (rangeEnd - rangeStart)) * 100));
    }

    // Get recent history from pontos_log
    const { data: historico } = await supabase
      .from('franqueado_pontos_log')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50) as any;

    setPontosInfo({
      totalPontosSemestre,
      saldoDisponivel: Math.max(0, saldoDisponivel),
      categoria,
      proximaCategoria,
      pontosParaProxima: Math.max(0, pontosParaProxima),
      progressoCategoria,
      historico: historico || [],
    });

    setLoading(false);
  }, [user, escolaIds]);

  useEffect(() => {
    fetchPontos();
  }, [fetchPontos]);

  return { pontosInfo, loading, fetchPontos };
}
