import { useState, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { MultiSelect } from '@/components/ui/multi-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Copy, Check, Plus, ClipboardCheck, TrendingUp, Building2, Calendar, ArrowUp, ArrowDown, Minus, Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { useNpsPesquisas } from '@/hooks/useNpsPesquisas';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';

const emojis = ['😡', '😞', '😐', '🙂', '😄', '🤩'];

function getEmojiForScore(score: number) {
  const idx = Math.round(Math.min(5, Math.max(0, score)));
  return emojis[idx];
}

function scoreColor(score: number) {
  if (score >= 4.5) return 'text-emerald-500';
  if (score >= 3.5) return 'text-green-500';
  if (score >= 2.5) return 'text-yellow-500';
  if (score >= 1.5) return 'text-orange-500';
  return 'text-red-500';
}

function progressColor(score: number) {
  if (score >= 4.5) return 'bg-emerald-500';
  if (score >= 3.5) return 'bg-green-500';
  if (score >= 2.5) return 'bg-yellow-500';
  if (score >= 1.5) return 'bg-orange-500';
  return 'bg-red-500';
}

export default function NpsAdmin() {
  const { data: pesquisas, isLoading, createPesquisa, deletePesquisas } = useNpsPesquisas();
  const [showDialog, setShowDialog] = useState(false);
  const [selectedFranqueados, setSelectedFranqueados] = useState<string[]>([]);
  const [creatingProgress, setCreatingProgress] = useState<{ current: number; total: number } | null>(null);
  const [filterMonth, setFilterMonth] = useState<string>('all');
  const [dashboardMonth, setDashboardMonth] = useState<string>('latest');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedEscola, setSelectedEscola] = useState<{ escolaId: string; nome: string } | null>(null);

  // Fetch franqueados (users with franqueado role)
  const { data: franqueados } = useQuery({
    queryKey: ['franqueados_for_nps'],
    queryFn: async () => {
      const { data: roles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'franqueado');
      if (!roles?.length) return [];
      const userIds = roles.map(r => r.user_id);
      const [{ data: profiles }, { data: usuarioEscolas }] = await Promise.all([
        supabase.from('profiles').select('user_id, nome, escola_id').in('user_id', userIds),
        supabase.from('usuario_escolas').select('user_id, escola_id').in('user_id', userIds),
      ]);
      // Build a map of user_id -> first escola from usuario_escolas
      const ueMap: Record<string, string> = {};
      usuarioEscolas?.forEach(ue => {
        if (!ueMap[ue.user_id]) ueMap[ue.user_id] = ue.escola_id;
      });
      // Merge: prioritize usuario_escolas over profiles.escola_id
      return (profiles || []).map(p => ({
        ...p,
        escola_id: ueMap[p.user_id] || p.escola_id,
      }));
    },
  });

  // Fetch escolas for mapping
  const { data: escolas } = useQuery({
    queryKey: ['escolas_for_nps'],
    queryFn: async () => {
      const { data } = await supabase.from('escolas').select('id, nome').eq('ativa', true);
      return data || [];
    },
  });

  const escolasMap = useMemo(() => {
    const m: Record<string, string> = {};
    escolas?.forEach(e => { m[e.id] = e.nome; });
    return m;
  }, [escolas]);

  const franqueadosMap = useMemo(() => {
    const m: Record<string, { nome: string; escola_id: string | null }> = {};
    franqueados?.forEach(f => { m[f.user_id] = { nome: f.nome, escola_id: f.escola_id }; });
    return m;
  }, [franqueados]);

  // Group all respondidas by month
  const respondidasByMonth = useMemo(() => {
    const all = pesquisas?.filter(p => p.respondido_at) || [];
    const byMonth: Record<string, typeof all> = {};
    all.forEach(p => {
      const d = new Date(p.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!byMonth[key]) byMonth[key] = [];
      byMonth[key].push(p);
    });
    return byMonth;
  }, [pesquisas]);

  const sortedMonthKeys = useMemo(() => Object.keys(respondidasByMonth).sort(), [respondidasByMonth]);

  // Available months for filter (from all pesquisas, not just respondidas)
  const monthOptions = useMemo(() => {
    if (!pesquisas?.length) return [];
    const months = new Set<string>();
    pesquisas.forEach(p => {
      const d = new Date(p.created_at);
      months.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    });
    return Array.from(months).sort().reverse().map(m => {
      const [y, mo] = m.split('-');
      const label = new Date(Number(y), Number(mo) - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      return { value: m, label: label.charAt(0).toUpperCase() + label.slice(1) };
    });
  }, [pesquisas]);

  // Dashboard month options (only months with responses)
  const dashboardMonthOptions = useMemo(() => {
    return sortedMonthKeys.slice().reverse().map(m => {
      const [y, mo] = m.split('-');
      const label = new Date(Number(y), Number(mo) - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      return { value: m, label: label.charAt(0).toUpperCase() + label.slice(1) };
    });
  }, [sortedMonthKeys]);

  // Filtered pesquisas for table
  const filteredPesquisas = useMemo(() => {
    if (!pesquisas) return [];
    if (filterMonth === 'all') return pesquisas;
    return pesquisas.filter(p => {
      const d = new Date(p.created_at);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === filterMonth;
    });
  }, [pesquisas, filterMonth]);

  // Dashboard: selected month respondidas + previous month for comparison
  const selectedMonthKey = useMemo(() => {
    if (dashboardMonth === 'latest') return sortedMonthKeys[sortedMonthKeys.length - 1] || null;
    return dashboardMonth;
  }, [dashboardMonth, sortedMonthKeys]);

  const dashboardRespondidas = useMemo(() => {
    if (!selectedMonthKey) return [];
    return respondidasByMonth[selectedMonthKey] || [];
  }, [selectedMonthKey, respondidasByMonth]);

  const previousRespondidas = useMemo(() => {
    if (!selectedMonthKey) return [];
    const idx = sortedMonthKeys.indexOf(selectedMonthKey);
    if (idx <= 0) return [];
    return respondidasByMonth[sortedMonthKeys[idx - 1]] || [];
  }, [selectedMonthKey, sortedMonthKeys, respondidasByMonth]);

  const calcAvg = (items: typeof dashboardRespondidas, key: 'nota_pedagogico' | 'nota_comercial' | 'nota_marketing' | 'nota_satisfacao_marca') => {
    const vals = items.filter(p => p[key] !== null).map(p => p[key]!);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };

  const departmentStats = useMemo(() => {
    if (!dashboardRespondidas.length) return null;
    const keys = ['nota_pedagogico', 'nota_comercial', 'nota_marketing', 'nota_satisfacao_marca'] as const;
    const labels = ['Suporte Pedagógico', 'Suporte Comercial', 'Marketing (Postagens)', 'Satisfação com a Marca'];
    const icons = ['📚', '💼', '📱', '💜'];
    return keys.map((key, i) => {
      const avg = calcAvg(dashboardRespondidas, key);
      const prevAvg = previousRespondidas.length ? calcAvg(previousRespondidas, key) : null;
      return { label: labels[i], key, avg, icon: icons[i], variation: prevAvg !== null ? avg - prevAvg : null };
    });
  }, [dashboardRespondidas, previousRespondidas]);

  // Ranking by escola with evolution
  const escolaRanking = useMemo(() => {
    if (!dashboardRespondidas.length) return [];
    const calcEscolaAvgs = (items: typeof dashboardRespondidas) => {
      const byEscola: Record<string, { total: number; count: number }> = {};
      items.forEach(p => {
        const eid = p.escola_id || franqueadosMap[p.franqueado_user_id]?.escola_id;
        if (!eid) return;
        if (!byEscola[eid]) byEscola[eid] = { total: 0, count: 0 };
        const notas = [p.nota_pedagogico, p.nota_comercial, p.nota_marketing, p.nota_satisfacao_marca].filter(n => n !== null) as number[];
        const avg = notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : 0;
        byEscola[eid].total += avg;
        byEscola[eid].count += 1;
      });
      return Object.fromEntries(Object.entries(byEscola).map(([id, { total, count }]) => [id, total / count]));
    };
    const currentAvgs = calcEscolaAvgs(dashboardRespondidas);
    const prevAvgs = previousRespondidas.length ? calcEscolaAvgs(previousRespondidas) : null;

    const byEscola: Record<string, { total: number; count: number }> = {};
    dashboardRespondidas.forEach(p => {
      const eid = p.escola_id || franqueadosMap[p.franqueado_user_id]?.escola_id;
      if (!eid) return;
      if (!byEscola[eid]) byEscola[eid] = { total: 0, count: 0 };
      const notas = [p.nota_pedagogico, p.nota_comercial, p.nota_marketing, p.nota_satisfacao_marca].filter(n => n !== null) as number[];
      const avg = notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : 0;
      byEscola[eid].total += avg;
      byEscola[eid].count += 1;
    });

    return Object.entries(byEscola)
      .map(([escolaId, { total, count }]) => ({
        escolaId,
        nome: escolasMap[escolaId] || 'Escola desconhecida',
        avg: total / count,
        count,
        variation: prevAvgs && prevAvgs[escolaId] != null ? (total / count) - prevAvgs[escolaId] : null,
      }))
      .sort((a, b) => b.avg - a.avg);
  }, [dashboardRespondidas, previousRespondidas, escolasMap, franqueadosMap]);

  // Franqueados that already have a pending survey
  const pendingFranqueadoIds = useMemo(() => {
    return new Set(pesquisas?.filter(p => !p.respondido_at).map(p => p.franqueado_user_id) || []);
  }, [pesquisas]);

  const availableFranqueadoOptions = useMemo(() => {
    return (franqueados || [])
      .filter(f => !pendingFranqueadoIds.has(f.user_id))
      .map(f => ({
        value: f.user_id,
        label: `${f.nome}${f.escola_id ? ` (${escolasMap[f.escola_id] || ''})` : ''}`,
      }));
  }, [franqueados, pendingFranqueadoIds, escolasMap]);

  const handleCreate = async () => {
    if (!selectedFranqueados.length) return;
    setCreatingProgress({ current: 0, total: selectedFranqueados.length });
    for (let i = 0; i < selectedFranqueados.length; i++) {
      const uid = selectedFranqueados[i];
      const f = franqueadosMap[uid];
      setCreatingProgress({ current: i + 1, total: selectedFranqueados.length });
      await createPesquisa.mutateAsync({
        franqueado_user_id: uid,
        escola_id: f?.escola_id || undefined,
      });
    }
    setCreatingProgress(null);
    setShowDialog(false);
    setSelectedFranqueados([]);
  };

  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(`https://franqueados.clubefive.com.br/nps-pesquisa/${token}`);
    setCopiedToken(token);
    toast.success('Link copiado!');
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const handleSelectAll = () => {
    if (selectedFranqueados.length === availableFranqueadoOptions.length) {
      setSelectedFranqueados([]);
    } else {
      setSelectedFranqueados(availableFranqueadoOptions.map(o => o.value));
    }
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    if (selectedIds.size === filteredPesquisas.length && filteredPesquisas.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredPesquisas.map(p => p.id)));
    }
  };

  const handleBulkDelete = async () => {
    await deletePesquisas.mutateAsync(Array.from(selectedIds));
    setSelectedIds(new Set());
    setShowDeleteConfirm(false);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">NPS - Pesquisa de Satisfação</h1>
            <p className="text-muted-foreground">Gerencie pesquisas e acompanhe a satisfação dos franqueados</p>
          </div>
          <Button onClick={() => setShowDialog(true)} className="gap-2">
            <Plus className="h-4 w-4" /> Nova Pesquisa
          </Button>
        </div>

        <Tabs defaultValue="dashboard">
          <TabsList>
            <TabsTrigger value="dashboard" className="gap-2"><TrendingUp className="h-4 w-4" /> Dashboard</TabsTrigger>
            <TabsTrigger value="pesquisas" className="gap-2"><ClipboardCheck className="h-4 w-4" /> Pesquisas</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6 mt-4">
            {/* Month filter */}
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <Select value={dashboardMonth} onValueChange={setDashboardMonth}>
                <SelectTrigger className="w-[220px]">
                  <SelectValue placeholder="Período" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="latest">Último mês</SelectItem>
                  {dashboardMonthOptions.map(o => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {previousRespondidas.length === 0 && dashboardRespondidas.length > 0 && (
                <span className="text-xs text-muted-foreground">Sem mês anterior para comparação</span>
              )}
            </div>

            {/* Department Stats */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {departmentStats?.map(dept => (
                <Card key={dept.key} className="relative overflow-hidden">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-2xl">{dept.icon}</span>
                      <span className="text-3xl">{getEmojiForScore(dept.avg)}</span>
                    </div>
                    <p className="text-sm font-medium text-muted-foreground">{dept.label}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`text-2xl font-bold ${scoreColor(dept.avg)}`}>{dept.avg.toFixed(1)}</span>
                      <span className="text-xs text-muted-foreground">/5</span>
                      {dept.variation !== null && (
                        <span className={`flex items-center gap-0.5 text-sm font-medium ${dept.variation > 0 ? 'text-emerald-500' : dept.variation < 0 ? 'text-red-500' : 'text-muted-foreground'}`}>
                          {dept.variation > 0 ? <ArrowUp className="h-3.5 w-3.5" /> : dept.variation < 0 ? <ArrowDown className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                          {dept.variation > 0 ? '+' : ''}{dept.variation.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
                      <div className={`h-full rounded-full transition-all ${progressColor(dept.avg)}`} style={{ width: `${(dept.avg / 5) * 100}%` }} />
                    </div>
                  </CardContent>
                </Card>
              )) || (
                <div className="col-span-full text-center py-8 text-muted-foreground">
                  Nenhuma pesquisa respondida ainda.
                </div>
              )}
            </div>

            {/* Ranking */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5" /> Ranking de Satisfação por Escola</CardTitle>
                <CardDescription>Escolas ordenadas pela média geral de satisfação</CardDescription>
              </CardHeader>
              <CardContent>
                {escolaRanking.length ? (
                  <div className="space-y-3">
                    {escolaRanking.map((escola, i) => (
                      <div key={escola.escolaId} className="flex items-center gap-4 rounded-lg border p-3 cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => setSelectedEscola({ escolaId: escola.escolaId, nome: escola.nome })}>
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                          {i + 1}º
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{escola.nome}</p>
                          <p className="text-xs text-muted-foreground">{escola.count} pesquisa(s)</p>
                        </div>
                        <span className="text-2xl">{getEmojiForScore(escola.avg)}</span>
                        <div className="w-32">
                          <div className="flex items-center gap-1">
                            <span className={`text-lg font-bold ${scoreColor(escola.avg)}`}>{escola.avg.toFixed(1)}</span>
                            <span className="text-xs text-muted-foreground">/5</span>
                            {escola.variation !== null && (
                              <span className={`flex items-center gap-0.5 text-xs font-medium ml-1 ${escola.variation > 0 ? 'text-emerald-500' : escola.variation < 0 ? 'text-red-500' : 'text-muted-foreground'}`}>
                                {escola.variation > 0 ? <ArrowUp className="h-3 w-3" /> : escola.variation < 0 ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                                {escola.variation > 0 ? '+' : ''}{escola.variation.toFixed(1)}
                              </span>
                            )}
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                            <div className={`h-full rounded-full ${progressColor(escola.avg)}`} style={{ width: `${(escola.avg / 5) * 100}%` }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center py-8 text-muted-foreground">Nenhuma pesquisa respondida ainda.</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pesquisas" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle>Pesquisas Criadas</CardTitle>
                <div className="flex items-center gap-2">
                  {selectedIds.size > 0 && (
                    <Button variant="destructive" size="sm" onClick={() => setShowDeleteConfirm(true)} className="gap-2">
                      <Trash2 className="h-4 w-4" /> Excluir {selectedIds.size}
                    </Button>
                  )}
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <Select value={filterMonth} onValueChange={setFilterMonth}>
                    <SelectTrigger className="w-[200px]">
                      <SelectValue placeholder="Filtrar por mês" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos os meses</SelectItem>
                      {monthOptions.map(o => (
                        <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={filteredPesquisas.length > 0 && selectedIds.size === filteredPesquisas.length}
                          onCheckedChange={toggleSelectAllFiltered}
                        />
                      </TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead>Franqueado</TableHead>
                      <TableHead>Escola</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Notas</TableHead>
                      <TableHead>Link</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPesquisas.map(p => (
                      <TableRow key={p.id} data-state={selectedIds.has(p.id) ? 'selected' : undefined}>
                        <TableCell>
                          <Checkbox
                            checked={selectedIds.has(p.id)}
                            onCheckedChange={() => toggleSelectId(p.id)}
                          />
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {new Date(p.created_at).toLocaleDateString('pt-BR')}
                        </TableCell>
                        <TableCell className="font-medium">{franqueadosMap[p.franqueado_user_id]?.nome || '—'}</TableCell>
                        <TableCell>{p.escola_id ? escolasMap[p.escola_id] || '—' : '—'}</TableCell>
                        <TableCell>
                          {p.respondido_at ? (
                            <Badge variant="default" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Respondida</Badge>
                          ) : (
                            <Badge variant="secondary">Pendente</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {p.respondido_at ? (
                            <div className="flex gap-1 text-sm">
                              <span title="Pedagógico">📚{p.nota_pedagogico}</span>
                              <span title="Comercial">💼{p.nota_comercial}</span>
                              <span title="Marketing">📱{p.nota_marketing}</span>
                              <span title="Marca">💜{p.nota_satisfacao_marca}</span>
                            </div>
                          ) : '—'}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => copyLink(p.token)}>
                            {copiedToken === p.token ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {!filteredPesquisas.length && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                          Nenhuma pesquisa encontrada.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova Pesquisa NPS</DialogTitle>
            <DialogDescription>Selecione os franqueados para enviar a pesquisa de satisfação.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <MultiSelect
                  options={availableFranqueadoOptions}
                  selected={selectedFranqueados}
                  onChange={setSelectedFranqueados}
                  placeholder="Selecione os franqueados"
                  emptyMessage="Nenhum franqueado disponível (todos já possuem pesquisa pendente)."
                  maxDisplayItems={1}
                />
              </div>
              <Button variant="outline" size="sm" onClick={handleSelectAll} type="button">
                {selectedFranqueados.length === availableFranqueadoOptions.length && availableFranqueadoOptions.length > 0 ? 'Desmarcar' : 'Todos'}
              </Button>
            </div>
            {selectedFranqueados.length > 0 && (
              <p className="text-sm text-muted-foreground">{selectedFranqueados.length} franqueado(s) selecionado(s)</p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDialog(false)}>Cancelar</Button>
              <Button onClick={handleCreate} disabled={!selectedFranqueados.length || !!creatingProgress}>
                {creatingProgress
                  ? `Criando ${creatingProgress.current} de ${creatingProgress.total}...`
                  : `Criar e Gerar ${selectedFranqueados.length > 1 ? 'Links' : 'Link'}`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir pesquisas</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir {selectedIds.size} pesquisa(s)? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Escola detail dialog */}
      <Dialog open={!!selectedEscola} onOpenChange={(open) => !open && setSelectedEscola(null)}>
        <DialogContent className="max-w-md p-0 overflow-hidden border-0">
          <div className="p-6 space-y-5" style={{ background: 'linear-gradient(135deg, #161128, #1e1640)' }}>
            <DialogHeader>
              <DialogTitle className="text-white text-lg">Pesquisa NPS — {selectedEscola?.nome}</DialogTitle>
              <DialogDescription className="text-white/50">Respostas do período selecionado</DialogDescription>
            </DialogHeader>

            {(() => {
              const respostas = dashboardRespondidas.filter(p => {
                const eid = p.escola_id || franqueadosMap[p.franqueado_user_id]?.escola_id;
                return eid === selectedEscola?.escolaId;
              });
              if (!respostas.length) return <p className="text-white/60 text-center py-4">Nenhuma resposta encontrada.</p>;

              const questions = [
                { key: 'nota_pedagogico' as const, label: 'Suporte Pedagógico' },
                { key: 'nota_comercial' as const, label: 'Suporte Comercial' },
                { key: 'nota_marketing' as const, label: 'Marketing (Postagens)' },
                { key: 'nota_satisfacao_marca' as const, label: 'Satisfação com a Marca' },
              ];

              return respostas.map((r, idx) => {
                const notas = [r.nota_pedagogico, r.nota_comercial, r.nota_marketing, r.nota_satisfacao_marca].filter(n => n !== null) as number[];
                const media = notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : 0;
                return (
                  <div key={r.id} className={`space-y-3 ${idx > 0 ? 'border-t border-white/10 pt-4' : ''}`}>
                    {respostas.length > 1 && (
                      <p className="text-sm font-medium text-purple-300">{franqueadosMap[r.franqueado_user_id]?.nome || 'Franqueado'}</p>
                    )}
                    {questions.map(q => {
                      const nota = r[q.key];
                      return (
                        <div key={q.key} className="space-y-1">
                          <p className="text-sm text-white/80">{q.label}</p>
                          <div className="flex gap-2 justify-center">
                            {emojis.map((emoji, i) => (
                              <div
                                key={i}
                                className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg ${
                                  nota === i
                                    ? 'bg-purple-500/40 ring-2 ring-purple-400 shadow-lg shadow-purple-500/20'
                                    : 'bg-white/5'
                                }`}
                              >
                                {emoji}
                              </div>
                            ))}
                          </div>
                          {nota !== null && (
                            <p className="text-center text-xs text-purple-300">{emojis[nota]} {['Péssimo', 'Ruim', 'Regular', 'Bom', 'Ótimo', 'Excelente'][nota]}</p>
                          )}
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <span className="text-white/60 text-sm">Média geral:</span>
                      <span className="text-xl font-bold text-white">{media.toFixed(1)}</span>
                      <span className="text-white/40 text-sm">/5</span>
                      <span className="text-2xl ml-1">{getEmojiForScore(media)}</span>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
