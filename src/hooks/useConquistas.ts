import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const BRINDES = [
  'Copo Exclusivo Five',
  'Camiseta Five',
  'Caderno do Pedrinho',
  'Estojo + Lápis Five',
];

export interface ConquistaPremio {
  id: string;
  user_id: string;
  escola_id: string;
  escola_nome: string;
  user_nome: string;
  brinde: string;
  mes: number;
  ano: number;
  enviado: boolean;
  enviado_em: string | null;
  created_at: string;
}

export function useConquistas() {
  const { user, profile } = useAuth();
  const [showAchievement, setShowAchievement] = useState(false);
  const [showScratchCard, setShowScratchCard] = useState(false);
  const [currentPrize, setCurrentPrize] = useState<string>('');
  const [currentEscolaNome, setCurrentEscolaNome] = useState<string>('');

  const checkAndTriggerAchievement = async (escolaId: string, escolaNome: string) => {
    if (!user) return;

    const now = new Date();
    const mes = now.getMonth() + 1;
    const ano = now.getFullYear();

    // Check if user already won this month for this school
    const { data: existing } = await supabase
      .from('conquista_premios')
      .select('id')
      .eq('user_id', user.id)
      .eq('escola_id', escolaId)
      .eq('mes', mes)
      .eq('ano', ano)
      .limit(1);

    if (existing && existing.length > 0) return;

    // Count this school's enrollments this month
    const startOfMonth = `${ano}-${String(mes).padStart(2, '0')}-01`;
    const endOfMonth = new Date(ano, mes, 0);
    const endStr = `${ano}-${String(mes).padStart(2, '0')}-${String(endOfMonth.getDate()).padStart(2, '0')}`;

    const { count } = await supabase
      .from('matriculas')
      .select('id', { count: 'exact', head: true })
      .eq('escola_id', escolaId)
      .gte('data_matricula', startOfMonth)
      .lte('data_matricula', endStr);

    if (count !== null && count >= 10) {
      // Pick random prize
      const prize = BRINDES[Math.floor(Math.random() * BRINDES.length)];
      setCurrentPrize(prize);
      setCurrentEscolaNome(escolaNome);

      // Save to DB
      await supabase.from('conquista_premios').insert({
        user_id: user.id,
        escola_id: escolaId,
        escola_nome: escolaNome,
        user_nome: profile?.nome || '',
        brinde: prize,
        mes,
        ano,
      } as any);

      // Show achievement banner first
      setShowAchievement(true);
    }
  };

  const onAchievementClose = () => {
    setShowAchievement(false);
    // Then show scratch card
    setShowScratchCard(true);
  };

  const onScratchCardClose = () => {
    setShowScratchCard(false);
    setCurrentPrize('');
    setCurrentEscolaNome('');
  };

  return {
    showAchievement,
    showScratchCard,
    currentPrize,
    currentEscolaNome,
    checkAndTriggerAchievement,
    onAchievementClose,
    onScratchCardClose,
  };
}

export function useConquistasPremios(mes: number, ano: number) {
  const [premios, setPremios] = useState<ConquistaPremio[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchPremios = async () => {
    setLoading(true);
    const query = supabase
      .from('conquista_premios')
      .select('*')
      .eq('mes', mes)
      .eq('ano', ano)
      .order('created_at', { ascending: false });

    const { data } = await query;
    if (data) setPremios(data as any as ConquistaPremio[]);
    setLoading(false);
  };

  const marcarEnviado = async (id: string, dataEnvio: Date) => {
    await supabase
      .from('conquista_premios')
      .update({ enviado: true, enviado_em: dataEnvio.toISOString() } as any)
      .eq('id', id);
    await fetchPremios();
  };

  const desmarcarEnviado = async (id: string) => {
    await supabase
      .from('conquista_premios')
      .update({ enviado: false, enviado_em: null } as any)
      .eq('id', id);
    await fetchPremios();
  };

  return { premios, loading, fetchPremios, marcarEnviado, desmarcarEnviado };
}
