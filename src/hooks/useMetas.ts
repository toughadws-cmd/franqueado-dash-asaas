import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export interface Meta {
  id: string;
  escola_id: string;
  mes: number;
  ano: number;
  valor: number;
  created_at: string;
  updated_at: string;
  created_by: string;
  escola_nome?: string;
}

export interface MetaWithProgress extends Meta {
  realizado: number;
  percentual: number;
}

export interface CreateMetaData {
  escola_id: string;
  mes: number;
  ano: number;
  valor: number;
}

export interface UseMetasOptions {
  mes?: number;
  ano?: number;
  escolaIds?: string[];
  livroIds?: string[];
}

export const useMetas = (options?: UseMetasOptions) => {
  const [metas, setMetas] = useState<MetaWithProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { user } = useAuth();

  const currentDate = new Date();
  const currentMonth = options?.mes ?? currentDate.getMonth() + 1;
  const currentYear = options?.ano ?? currentDate.getFullYear();
  const escolaFilterIds = options?.escolaIds || [];
  const livroFilterIds = options?.livroIds || [];

  const fetchMetas = async () => {
    try {
      setLoading(true);

      // Fetch metas for the specified month/year
      let metasQuery = supabase
        .from('metas')
        .select('*')
        .eq('mes', currentMonth)
        .eq('ano', currentYear);

      // If escola filter is applied, filter metas by escola
      if (escolaFilterIds.length > 0) {
        metasQuery = metasQuery.in('escola_id', escolaFilterIds);
      }

      const { data: metasData, error: metasError } = await metasQuery;

      if (metasError) throw metasError;

      // Fetch escolas to get names
      const { data: escolasData, error: escolasError } = await supabase
        .from('escolas')
        .select('id, nome');

      if (escolasError) throw escolasError;

      // Fetch matriculas for the same period to calculate progress
      const startDate = new Date(currentYear, currentMonth - 1, 1);
      const endDate = new Date(currentYear, currentMonth, 0);
      
      let matriculasQuery = supabase
        .from('matriculas')
        .select('escola_id, livro_id')
        .gte('data_matricula', startDate.toISOString().split('T')[0])
        .lte('data_matricula', endDate.toISOString().split('T')[0]);

      // Apply escola filter to matriculas too
      if (escolaFilterIds.length > 0) {
        matriculasQuery = matriculasQuery.in('escola_id', escolaFilterIds);
      }

      const { data: matriculasData, error: matriculasError } = await matriculasQuery;

      if (matriculasError) throw matriculasError;

      // Filter by livro in frontend (since we need all columns for aggregation)
      let filteredMatriculas = matriculasData || [];
      if (livroFilterIds.length > 0) {
        filteredMatriculas = filteredMatriculas.filter(
          (m) => m.livro_id && livroFilterIds.includes(m.livro_id)
        );
      }

      // Count matriculas per escola
      const matriculasPorEscola: Record<string, number> = {};
      filteredMatriculas.forEach((m) => {
        matriculasPorEscola[m.escola_id] = (matriculasPorEscola[m.escola_id] || 0) + 1;
      });

      // Map escola names and calculate progress
      const escolaMap = new Map(escolasData?.map((e) => [e.id, e.nome]));
      
      const metasWithProgress: MetaWithProgress[] = (metasData || []).map((meta) => {
        const realizado = matriculasPorEscola[meta.escola_id] || 0;
        const percentual = meta.valor > 0 ? Math.round((realizado / meta.valor) * 100) : 0;
        
        return {
          ...meta,
          escola_nome: escolaMap.get(meta.escola_id) || 'Escola não encontrada',
          realizado,
          percentual,
        };
      });

      setMetas(metasWithProgress);
    } catch (error: any) {
      toast({
        title: 'Erro ao carregar metas',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const createMeta = async (data: CreateMetaData) => {
    try {
      const { error } = await supabase.from('metas').insert({
        escola_id: data.escola_id,
        mes: data.mes,
        ano: data.ano,
        valor: data.valor,
        created_by: user?.id,
      });

      if (error) throw error;

      toast({
        title: 'Meta criada',
        description: 'A meta foi criada com sucesso.',
      });

      await fetchMetas();
      return { error: null };
    } catch (error: any) {
      toast({
        title: 'Erro ao criar meta',
        description: error.message,
        variant: 'destructive',
      });
      return { error };
    }
  };

  const updateMeta = async (id: string, valor: number) => {
    try {
      const { error } = await supabase
        .from('metas')
        .update({ valor })
        .eq('id', id);

      if (error) throw error;

      toast({
        title: 'Meta atualizada',
        description: 'A meta foi atualizada com sucesso.',
      });

      await fetchMetas();
      return { error: null };
    } catch (error: any) {
      toast({
        title: 'Erro ao atualizar meta',
        description: error.message,
        variant: 'destructive',
      });
      return { error };
    }
  };

  const deleteMeta = async (id: string) => {
    try {
      const { error } = await supabase.from('metas').delete().eq('id', id);

      if (error) throw error;

      toast({
        title: 'Meta removida',
        description: 'A meta foi removida com sucesso.',
      });

      await fetchMetas();
      return { error: null };
    } catch (error: any) {
      toast({
        title: 'Erro ao remover meta',
        description: error.message,
        variant: 'destructive',
      });
      return { error };
    }
  };

  const upsertMetas = async (metasToUpsert: CreateMetaData[]) => {
    try {
      const metasWithCreator = metasToUpsert.map((meta) => ({
        ...meta,
        created_by: user?.id,
      }));

      const { error } = await supabase
        .from('metas')
        .upsert(metasWithCreator, { onConflict: 'escola_id,mes,ano' });

      if (error) throw error;

      toast({
        title: 'Metas salvas',
        description: 'As metas foram salvas com sucesso.',
      });

      await fetchMetas();
      return { error: null };
    } catch (error: any) {
      toast({
        title: 'Erro ao salvar metas',
        description: error.message,
        variant: 'destructive',
      });
      return { error };
    }
  };

  const getMetaGeral = () => {
    const totalMeta = metas.reduce((sum, m) => sum + m.valor, 0);
    const totalRealizado = metas.reduce((sum, m) => sum + m.realizado, 0);
    const percentual = totalMeta > 0 ? Math.round((totalRealizado / totalMeta) * 100) : 0;

    return { totalMeta, totalRealizado, percentual };
  };

  const getEscolasAtingiram = () => metas.filter((m) => m.percentual >= 100).length;
  const getEscolasEmRisco = () => metas.filter((m) => m.percentual < 50 && m.percentual > 0).length;

  useEffect(() => {
    fetchMetas();

    const channelName = `metas-realtime-${currentMonth}-${currentYear}-${Math.random().toString(36).substr(2, 9)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'metas' },
        () => fetchMetas()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'matriculas' },
        () => fetchMetas()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentMonth, currentYear, JSON.stringify(escolaFilterIds), JSON.stringify(livroFilterIds)]);

  return {
    metas,
    loading,
    fetchMetas,
    createMeta,
    updateMeta,
    deleteMeta,
    upsertMetas,
    getMetaGeral,
    getEscolasAtingiram,
    getEscolasEmRisco,
    currentMonth,
    currentYear,
  };
};
