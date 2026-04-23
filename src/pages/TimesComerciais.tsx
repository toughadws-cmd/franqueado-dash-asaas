import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, Medal, Swords, Target, Trophy, Users } from 'lucide-react';
import { MatricloudLayout } from '@/components/layout/MatricloudLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useCommercialTeams, type TeamPeriod } from '@/hooks/useCommercialTeams';
import { useEscolas } from '@/hooks/useEscolas';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MultiSelect } from '@/components/ui/multi-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

const PERIOD_OPTIONS: { value: TeamPeriod; label: string }[] = [
  { value: 'all', label: 'Todo o período' },
  { value: 'thisMonth', label: 'Este mês' },
  { value: 'last30', label: 'Últimos 30 dias' },
  { value: 'last7', label: 'Últimos 7 dias' },
];

export default function TimesComerciais() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const [period, setPeriod] = useState<TeamPeriod>('all');
  const { escolas } = useEscolas();
  const { teams, directors, ranking, loading, saving, error, createTeam, updateTeam, updateTeamSchools } = useCommercialTeams(period);
  const [drafts, setDrafts] = useState<Record<string, { nome: string; diretor_user_id: string; escolaIds: string[] }>>({});
  const [newTeamDraft, setNewTeamDraft] = useState({ nome: '', diretor_user_id: '' });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [authLoading, navigate, user]);

  useEffect(() => {
    const nextDrafts = teams.reduce<Record<string, { nome: string; diretor_user_id: string; escolaIds: string[] }>>((acc, team) => {
      acc[team.id] = {
        nome: team.nome,
        diretor_user_id: team.diretor_user_id,
        escolaIds: team.escolas.map((escola) => escola.id),
      };
      return acc;
    }, {});

    setDrafts(nextDrafts);
  }, [teams]);

  const escolaOptions = useMemo(
    () => escolas.map((escola) => ({ value: escola.id, label: escola.nome })),
    [escolas]
  );

  const topTeam = ranking[0];
  const totalMatriculas = ranking.reduce((sum, team) => sum + team.totalMatriculas, 0);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <MatricloudLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-bold">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Swords className="h-6 w-6" />
              </div>
              Times Comerciais
            </h1>
            <p className="mt-2 text-muted-foreground">
              Organize os dois times, escolha os diretores e acompanhe a competição por matrículas.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <Select value={period} onValueChange={(value) => setPeriod(value as TeamPeriod)}>
              <SelectTrigger className="w-full sm:w-52">
                <SelectValue placeholder="Selecione o período" />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Time líder</p>
                <p className="text-xl font-semibold">{topTeam?.teamName || '—'}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Matrículas no período</p>
                <p className="text-xl font-semibold">{totalMatriculas}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Times cadastrados</p>
                <p className="text-xl font-semibold">{teams.length}/2</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {error && (
          <Card className="border-destructive/40">
            <CardContent className="p-6 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}

        <div className={`grid gap-6 ${isAdmin ? 'xl:grid-cols-[1.15fr_0.85fr]' : ''}`}>
          {isAdmin && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Configuração dos times</CardTitle>
                <CardDescription>
                  Defina até dois times comerciais, nomeie cada um e vincule as escolas de competição.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {loading ? (
                  <div className="space-y-4">
                    <Skeleton className="h-36 w-full" />
                    <Skeleton className="h-36 w-full" />
                  </div>
                ) : (
                  <>
                    {teams.map((team, index) => {
                      const draft = drafts[team.id];
                      if (!draft) return null;

                      return (
                        <Card key={team.id} className="border-border/60 bg-background/70 shadow-none">
                          <CardHeader className="pb-4">
                            <CardTitle className="flex items-center gap-2 text-lg">
                              {index === 0 ? <Crown className="h-5 w-5 text-primary" /> : <Medal className="h-5 w-5 text-primary" />}
                              {team.nome}
                            </CardTitle>
                            <CardDescription>Escolha o diretor e as escolas que fazem parte deste time.</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div className="grid gap-4 md:grid-cols-2">
                              <div className="space-y-2">
                                <Label>Nome do time</Label>
                                <Input
                                  value={draft.nome}
                                  onChange={(e) =>
                                    setDrafts((prev) => ({
                                      ...prev,
                                      [team.id]: { ...prev[team.id], nome: e.target.value },
                                    }))
                                  }
                                  placeholder="Ex.: Time Fênix"
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>Diretor responsável</Label>
                                <Select
                                  value={draft.diretor_user_id}
                                  onValueChange={(value) =>
                                    setDrafts((prev) => ({
                                      ...prev,
                                      [team.id]: { ...prev[team.id], diretor_user_id: value },
                                    }))
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Selecione um diretor" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {directors.map((director) => (
                                      <SelectItem key={director.user_id} value={director.user_id}>
                                        {director.nome}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <Label>Escolas do time</Label>
                              <MultiSelect
                                options={escolaOptions}
                                selected={draft.escolaIds}
                                onChange={(values) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [team.id]: { ...prev[team.id], escolaIds: values },
                                  }))
                                }
                                placeholder="Selecione as escolas"
                                className="h-10 w-full justify-between"
                              />
                            </div>

                            <div className="flex flex-col gap-3 sm:flex-row">
                              <Button
                                onClick={() => updateTeam(team.id, { nome: draft.nome, diretor_user_id: draft.diretor_user_id })}
                                disabled={saving || !draft.nome.trim() || !draft.diretor_user_id || !isAdmin}
                              >
                                Salvar dados do time
                              </Button>
                              <Button
                                variant="outline"
                                onClick={() => updateTeamSchools(team.id, draft.escolaIds)}
                                disabled={saving || !isAdmin}
                              >
                                Salvar escolas do time
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}

                    {teams.length < 2 && isAdmin && (
                      <Card className="border-dashed shadow-none">
                        <CardHeader>
                          <CardTitle className="text-lg">Criar novo time</CardTitle>
                          <CardDescription>Cadastre o próximo time comercial para completar a competição.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
                          <div className="space-y-2">
                            <Label>Nome do time</Label>
                            <Input
                              value={newTeamDraft.nome}
                              onChange={(e) => setNewTeamDraft((prev) => ({ ...prev, nome: e.target.value }))}
                              placeholder="Ex.: Time Impacto"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Diretor responsável</Label>
                            <Select
                              value={newTeamDraft.diretor_user_id}
                              onValueChange={(value) => setNewTeamDraft((prev) => ({ ...prev, diretor_user_id: value }))}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Selecione um diretor" />
                              </SelectTrigger>
                              <SelectContent>
                                {directors.map((director) => (
                                  <SelectItem key={director.user_id} value={director.user_id}>
                                    {director.nome}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            onClick={async () => {
                              const result = await createTeam(newTeamDraft);
                              if (!result.error) {
                                setNewTeamDraft({ nome: '', diretor_user_id: '' });
                              }
                            }}
                            disabled={saving || !newTeamDraft.nome.trim() || !newTeamDraft.diretor_user_id}
                          >
                            Criar time
                          </Button>
                        </CardContent>
                      </Card>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>
          )}

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Ranking por time</CardTitle>
                <CardDescription>Veja qual time está puxando a competição no período selecionado.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {loading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : ranking.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    Cadastre os times e vincule escolas para começar a competição.
                  </div>
                ) : (
                  ranking.map((team) => (
                    <Card key={team.teamId} className={team.posicao === 1 ? 'border-primary/30 bg-primary/5 shadow-none' : 'shadow-none'}>
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2">
                              <Badge variant={team.posicao === 1 ? 'default' : 'secondary'}>{team.posicao}º lugar</Badge>
                              <h3 className="text-lg font-semibold">{team.teamName}</h3>
                            </div>
                            <p className="mt-2 text-sm text-muted-foreground">Diretor: {team.diretorNome}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-2xl font-bold">{team.totalMatriculas}</p>
                            <p className="text-xs text-muted-foreground">matrículas</p>
                          </div>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-lg border border-border/60 bg-background/80 p-3">
                            <p className="text-xs uppercase tracking-wide text-muted-foreground">Hoje</p>
                            <p className="mt-1 text-xl font-semibold">{team.todayCount}</p>
                          </div>
                          <div className="rounded-lg border border-border/60 bg-background/80 p-3">
                            <p className="text-xs uppercase tracking-wide text-muted-foreground">Escolas no time</p>
                            <p className="mt-1 text-sm font-medium">{team.escolaNomes.length ? team.escolaNomes.join(', ') : 'Nenhuma escola vinculada'}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </MatricloudLayout>
  );
}
