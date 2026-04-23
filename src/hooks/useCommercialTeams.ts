import { useCallback, useEffect, useMemo, useState } from 'react';
import { startOfMonth, subDays, parseISO, isAfter } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export type TeamPeriod = 'all' | 'thisMonth' | 'last30' | 'last7';

export interface TeamDirectorOption {
  user_id: string;
  nome: string;
  email: string;
}

export interface CommercialTeam {
  id: string;
  nome: string;
  diretor_user_id: string;
  created_at: string;
  updated_at: string;
  escolas: { id: string; nome: string }[];
}

export interface TeamRankingItem {
  teamId: string;
  teamName: string;
  diretorNome: string;
  escolaIds: string[];
  escolaNomes: string[];
  totalMatriculas: number;
  todayCount: number;
  posicao: number;
}

const filterDatesByPeriod = (dates: string[], period: TeamPeriod) => {
  const now = new Date();

  if (period === 'thisMonth') {
    const monthStart = startOfMonth(now);
    return dates.filter((date) => {
      const parsed = parseISO(date);
      return isAfter(parsed, monthStart) || parsed.getTime() === monthStart.getTime();
    });
  }

  if (period === 'last30') {
    const start = subDays(now, 30);
    return dates.filter((date) => isAfter(parseISO(date), start));
  }

  if (period === 'last7') {
    const start = subDays(now, 7);
    return dates.filter((date) => isAfter(parseISO(date), start));
  }

  return dates;
};

export const useCommercialTeams = (period: TeamPeriod = 'all') => {
  const db = supabase as any;
  const [teams, setTeams] = useState<CommercialTeam[]>([]);
  const [directors, setDirectors] = useState<TeamDirectorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [{ data: teamsData, error: teamsError }, { data: directorsData, error: directorsError }] = await Promise.all([
        db
          .from('commercial_teams')
          .select('id, nome, diretor_user_id, created_at, updated_at, commercial_team_escolas(escola_id)')
          .order('created_at', { ascending: true }),
        db
          .from('profiles')
          .select('user_id, nome, email')
          .eq('ativo', true)
          .order('nome', { ascending: true }),
      ]);

      if (teamsError) throw teamsError;
      if (directorsError) throw directorsError;

      const escolaIds = Array.from(
        new Set(
          (teamsData || []).flatMap((team: any) =>
            (team.commercial_team_escolas || []).map((item: any) => item.escola_id)
          )
        )
      );

      const { data: escolasData, error: escolasError } = escolaIds.length
        ? await db.from('escolas').select('id, nome').in('id', escolaIds)
        : { data: [], error: null };

      if (escolasError) throw escolasError;

      const escolaMap = new Map((escolasData || []).map((escola: any) => [escola.id, escola.nome]));

      setTeams(
        (teamsData || []).map((team: any) => ({
          id: team.id,
          nome: team.nome,
          diretor_user_id: team.diretor_user_id,
          created_at: team.created_at,
          updated_at: team.updated_at,
          escolas: (team.commercial_team_escolas || [])
            .map((item: any) => ({
              id: item.escola_id,
              nome: escolaMap.get(item.escola_id) || 'Escola',
            }))
            .sort((a: any, b: any) => a.nome.localeCompare(b.nome, 'pt-BR')),
        }))
      );

      setDirectors((directorsData || []) as TeamDirectorOption[]);
    } catch (err) {
      console.error('Erro ao carregar times comerciais:', err);
      setError('Não foi possível carregar os times comerciais.');
    } finally {
      setLoading(false);
    }
  }, [db]);

  useEffect(() => {
    fetchData();

    const teamsChannel = db
      .channel('commercial-teams-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commercial_teams' }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'commercial_team_escolas' }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matriculas' }, fetchData)
      .subscribe();

    return () => {
      db.removeChannel(teamsChannel);
    };
  }, [db, fetchData]);

  const createTeam = useCallback(async (payload: { nome: string; diretor_user_id: string }) => {
    setSaving(true);
    try {
      const { error } = await db.from('commercial_teams').insert(payload);
      if (error) throw error;
      toast({ title: 'Time criado', description: 'O time comercial foi criado com sucesso.' });
      await fetchData();
      return { error: null };
    } catch (error) {
      console.error('Erro ao criar time:', error);
      toast({ title: 'Erro', description: 'Não foi possível criar o time.', variant: 'destructive' });
      return { error };
    } finally {
      setSaving(false);
    }
  }, [db, fetchData, toast]);

  const updateTeam = useCallback(async (teamId: string, payload: { nome: string; diretor_user_id: string }) => {
    setSaving(true);
    try {
      const { error } = await db.from('commercial_teams').update(payload).eq('id', teamId);
      if (error) throw error;
      toast({ title: 'Time atualizado', description: 'As informações do time foram salvas.' });
      await fetchData();
      return { error: null };
    } catch (error) {
      console.error('Erro ao atualizar time:', error);
      toast({ title: 'Erro', description: 'Não foi possível atualizar o time.', variant: 'destructive' });
      return { error };
    } finally {
      setSaving(false);
    }
  }, [db, fetchData, toast]);

  const updateTeamSchools = useCallback(async (teamId: string, escolaIds: string[]) => {
    setSaving(true);
    try {
      const { error: deleteError } = await db.from('commercial_team_escolas').delete().eq('team_id', teamId);
      if (deleteError) throw deleteError;

      if (escolaIds.length > 0) {
        const { error: insertError } = await db
          .from('commercial_team_escolas')
          .insert(escolaIds.map((escolaId) => ({ team_id: teamId, escola_id: escolaId })));

        if (insertError) throw insertError;
      }

      toast({ title: 'Escolas atualizadas', description: 'As escolas do time foram salvas.' });
      await fetchData();
      return { error: null };
    } catch (error) {
      console.error('Erro ao atualizar escolas do time:', error);
      toast({ title: 'Erro', description: 'Não foi possível salvar as escolas do time.', variant: 'destructive' });
      return { error };
    } finally {
      setSaving(false);
    }
  }, [db, fetchData, toast]);

  const [rankingItems, setRankingItems] = useState<TeamRankingItem[]>([]);

  const fetchRanking = useCallback(async () => {
    try {
      const escolaIds = Array.from(new Set(teams.flatMap((team) => team.escolas.map((escola) => escola.id))));

      if (escolaIds.length === 0) {
        setRankingItems(
          teams.map((team, index) => ({
            teamId: team.id,
            teamName: team.nome,
            diretorNome: directors.find((director) => director.user_id === team.diretor_user_id)?.nome || 'Sem diretor',
            escolaIds: team.escolas.map((escola) => escola.id),
            escolaNomes: team.escolas.map((escola) => escola.nome),
            totalMatriculas: 0,
            todayCount: 0,
            posicao: index + 1,
          }))
        );
        return;
      }

      const { data, error } = await db
        .from('matriculas')
        .select('escola_id, data_matricula')
        .in('escola_id', escolaIds);

      if (error) throw error;

      const now = new Date();
      const todayKey = now.toISOString().slice(0, 10);
      const filtered = filterDatesByPeriod((data || []).map((item: any) => item.data_matricula), period);
      const filteredSet = new Set(filtered);

      const items = teams
        .map((team) => {
          const ids = team.escolas.map((escola) => escola.id);
          const teamMatriculas = (data || []).filter(
            (matricula: any) => ids.includes(matricula.escola_id) && filteredSet.has(matricula.data_matricula)
          );
          const todayCount = (data || []).filter(
            (matricula: any) => ids.includes(matricula.escola_id) && matricula.data_matricula === todayKey
          ).length;

          return {
            teamId: team.id,
            teamName: team.nome,
            diretorNome: directors.find((director) => director.user_id === team.diretor_user_id)?.nome || 'Sem diretor',
            escolaIds: ids,
            escolaNomes: team.escolas.map((escola) => escola.nome),
            totalMatriculas: teamMatriculas.length,
            todayCount,
            posicao: 0,
          };
        })
        .sort((a, b) => b.totalMatriculas - a.totalMatriculas)
        .map((item, index) => ({ ...item, posicao: index + 1 }));

      setRankingItems(items);
    } catch (error) {
      console.error('Erro ao carregar ranking por time:', error);
      setRankingItems([]);
    }
  }, [db, directors, period, teams]);

  useEffect(() => {
    if (!loading) {
      fetchRanking();
    }
  }, [fetchRanking, loading]);

  return {
    teams,
    directors,
    loading,
    saving,
    error,
    ranking: rankingItems,
    createTeam,
    updateTeam,
    updateTeamSchools,
    refetch: fetchData,
  };
};