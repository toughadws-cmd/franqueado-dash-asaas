import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, DollarSign, Trophy, TrendingUp, CheckCircle2, Clock, Calendar, Save, Pencil } from 'lucide-react';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns';
import { ptBR } from 'date-fns/locale';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const VALOR_POR_MATRICULA = 2.5;

interface FiveCardPagamento {
  id: string;
  mes: number;
  ano: number;
  consultor_id: string;
  consultor_nome: string;
  valor: number;
  total_matriculas: number;
  pago: boolean;
  data_pagamento: string | null;
  created_at: string;
}

interface HistoryRow {
  mes: number;
  ano: number;
  consultor_id: string;
  consultor_nome: string;
  total_matriculas: number;
  valor: number;
  pago: boolean;
  data_pagamento: string | null;
  saved: boolean;
  savedId?: string;
}

export default function FiveCardAdmin() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isAdmin } = useAuth();
  const [pagamentos, setPagamentos] = useState<FiveCardPagamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterYear, setFilterYear] = useState(new Date().getFullYear());

  // Calculated history from matriculas
  const [calculatedHistory, setCalculatedHistory] = useState<HistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  // All consultors for edit dropdown
  const [allConsultores, setAllConsultores] = useState<{ user_id: string; nome: string }[]>([]);

  // Edit dialog state
  const [editingRow, setEditingRow] = useState<HistoryRow | null>(null);
  const [editConsultorId, setEditConsultorId] = useState('');
  const [editTotalMatriculas, setEditTotalMatriculas] = useState(0);
  const [editValor, setEditValor] = useState(0);
  const [editPago, setEditPago] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  // Real-time current month data
  const [currentMonthData, setCurrentMonthData] = useState<{
    total: number;
    lider: string;
    liderId: string;
    valor: number;
  } | null>(null);
  const [currentMonthLoading, setCurrentMonthLoading] = useState(true);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      navigate('/');
    }
  }, [user, authLoading, isAdmin, navigate]);

  // Fetch all consultores for edit dropdown
  useEffect(() => {
    const fetchConsultores = async () => {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, nome')
        .order('nome');
      if (profiles) setAllConsultores(profiles);
    };
    if (user && isAdmin) fetchConsultores();
  }, [user, isAdmin]);

  const handleOpenEdit = (row: HistoryRow) => {
    setEditingRow(row);
    setEditConsultorId(row.consultor_id);
    setEditTotalMatriculas(row.total_matriculas);
    setEditValor(row.valor);
    setEditPago(row.pago);
  };

  const handleEditMatriculasChange = (val: number) => {
    setEditTotalMatriculas(val);
    setEditValor(val * VALOR_POR_MATRICULA);
  };

  const handleSaveEdit = async () => {
    if (!editingRow) return;
    if (!editConsultorId || editConsultorId === 'unknown') {
      toast.error('Selecione um consultor');
      return;
    }

    setEditSaving(true);
    const consultorNome = allConsultores.find(c => c.user_id === editConsultorId)?.nome || '—';

    if (editingRow.saved && editingRow.savedId) {
      const { error } = await supabase
        .from('fivecard_pagamentos')
        .update({
          consultor_id: editConsultorId,
          consultor_nome: consultorNome,
          total_matriculas: editTotalMatriculas,
          valor: editValor,
          pago: editPago,
          data_pagamento: editPago ? format(new Date(), 'yyyy-MM-dd') : null,
        } as any)
        .eq('id', editingRow.savedId);

      if (error) {
        toast.error('Erro ao atualizar');
        setEditSaving(false);
        return;
      }

      setPagamentos(prev => prev.map(p => p.id === editingRow.savedId ? {
        ...p,
        consultor_id: editConsultorId,
        consultor_nome: consultorNome,
        total_matriculas: editTotalMatriculas,
        valor: editValor,
        pago: editPago,
        data_pagamento: editPago ? format(new Date(), 'yyyy-MM-dd') : null,
      } : p));
    } else {
      const { data, error } = await supabase
        .from('fivecard_pagamentos')
        .insert({
          mes: editingRow.mes,
          ano: editingRow.ano,
          consultor_id: editConsultorId,
          consultor_nome: consultorNome,
          total_matriculas: editTotalMatriculas,
          valor: editValor,
          pago: editPago,
          data_pagamento: editPago ? format(new Date(), 'yyyy-MM-dd') : null,
        } as any)
        .select()
        .single();

      if (error) {
        toast.error('Erro ao salvar');
        setEditSaving(false);
        return;
      }

      setPagamentos(prev => [data as FiveCardPagamento, ...prev]);
    }

    toast.success('Registro atualizado com sucesso!');
    setEditingRow(null);
    setEditSaving(false);
  };


  useEffect(() => {
    const fetchPagamentos = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('fivecard_pagamentos')
        .select('*')
        .order('ano', { ascending: false })
        .order('mes', { ascending: false });

      if (error) {
        console.error('Erro ao buscar pagamentos FiveCard:', error);
      } else {
        setPagamentos((data as FiveCardPagamento[]) || []);
      }
      setLoading(false);
    };

    if (user && isAdmin) fetchPagamentos();
  }, [user, isAdmin]);

  // Fetch current month real-time data
  useEffect(() => {
    const fetchCurrentMonth = async () => {
      setCurrentMonthLoading(true);
      const now = new Date();
      const monthStart = format(startOfMonth(now), 'yyyy-MM-dd');
      const monthEnd = format(endOfMonth(now), 'yyyy-MM-dd');

      const { data: matriculas, error: matError } = await supabase
        .from('matriculas')
        .select('consultor_id, data_matricula')
        .gte('data_matricula', monthStart)
        .lte('data_matricula', monthEnd);

      if (matError) {
        console.error('Erro:', matError);
        setCurrentMonthLoading(false);
        return;
      }

      const total = matriculas?.length || 0;
      const valor = total * VALOR_POR_MATRICULA;

      const countByConsultor: Record<string, number> = {};
      (matriculas || []).forEach(m => {
        if (m.consultor_id) {
          countByConsultor[m.consultor_id] = (countByConsultor[m.consultor_id] || 0) + 1;
        }
      });

      let liderId = '';
      let maxCount = 0;
      Object.entries(countByConsultor).forEach(([id, count]) => {
        if (count > maxCount) {
          maxCount = count;
          liderId = id;
        }
      });

      let liderNome = '—';
      if (liderId) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('nome')
          .eq('user_id', liderId)
          .single();
        if (profile) liderNome = profile.nome;
      }

      setCurrentMonthData({ total, lider: liderNome, liderId, valor });
      setCurrentMonthLoading(false);
    };

    if (user && isAdmin) fetchCurrentMonth();
  }, [user, isAdmin]);

  // Build history: fetch matriculas for filterYear, group by month, merge with saved pagamentos
  useEffect(() => {
    const buildHistory = async () => {
      setHistoryLoading(true);

      const yearStart = `${filterYear}-01-01`;
      const yearEnd = `${filterYear}-12-31`;

      const { data: matriculas, error } = await supabase
        .from('matriculas')
        .select('consultor_id, data_matricula')
        .gte('data_matricula', yearStart)
        .lte('data_matricula', yearEnd);

      if (error) {
        console.error('Erro ao buscar matrículas para histórico:', error);
        setHistoryLoading(false);
        return;
      }

      // Group by month -> consultor -> count
      const monthData: Record<number, Record<string, number>> = {};
      (matriculas || []).forEach(m => {
        const month = new Date(m.data_matricula + 'T00:00:00').getMonth() + 1;
        if (!monthData[month]) monthData[month] = {};
        const cid = m.consultor_id || 'unknown';
        monthData[month][cid] = (monthData[month][cid] || 0) + 1;
      });

      // Find leader per month
      const monthLeaders: Record<number, { id: string; count: number }> = {};
      Object.entries(monthData).forEach(([monthStr, consultors]) => {
        const month = Number(monthStr);
        let maxC = 0;
        let leaderId = '';
        Object.entries(consultors).forEach(([cid, count]) => {
          if (count > maxC) {
            maxC = count;
            leaderId = cid;
          }
        });
        const totalMonth = Object.values(consultors).reduce((s, c) => s + c, 0);
        monthLeaders[month] = { id: leaderId, count: totalMonth };
      });

      // Fetch profile names for all unique leader IDs
      const leaderIds = [...new Set(Object.values(monthLeaders).map(l => l.id))].filter(id => id !== 'unknown');
      let profileMap: Record<string, string> = {};
      if (leaderIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, nome')
          .in('user_id', leaderIds);
        (profiles || []).forEach(p => {
          profileMap[p.user_id] = p.nome;
        });
      }

      // Saved pagamentos for this year
      const savedForYear = pagamentos.filter(p => p.ano === filterYear);
      const savedByMonth: Record<number, FiveCardPagamento> = {};
      savedForYear.forEach(p => { savedByMonth[p.mes] = p; });

      // Merge: for each month that has matriculas OR saved record
      const allMonths = new Set([
        ...Object.keys(monthLeaders).map(Number),
        ...savedForYear.map(p => p.mes),
      ]);

      const rows: HistoryRow[] = [];
      allMonths.forEach(month => {
        const saved = savedByMonth[month];
        const calculated = monthLeaders[month];

        if (saved) {
          rows.push({
            mes: month,
            ano: filterYear,
            consultor_id: saved.consultor_id,
            consultor_nome: saved.consultor_nome,
            total_matriculas: saved.total_matriculas,
            valor: saved.valor,
            pago: saved.pago,
            data_pagamento: saved.data_pagamento,
            saved: true,
            savedId: saved.id,
          });
        } else if (calculated) {
          rows.push({
            mes: month,
            ano: filterYear,
            consultor_id: calculated.id,
            consultor_nome: profileMap[calculated.id] || '—',
            total_matriculas: calculated.count,
            valor: calculated.count * VALOR_POR_MATRICULA,
            pago: false,
            data_pagamento: null,
            saved: false,
          });
        }
      });

      rows.sort((a, b) => b.mes - a.mes);
      setCalculatedHistory(rows);
      setHistoryLoading(false);
    };

    if (user && isAdmin && !loading) buildHistory();
  }, [user, isAdmin, filterYear, pagamentos, loading]);

  const kpis = useMemo(() => {
    const totalPago = pagamentos.filter(p => p.pago).reduce((sum, p) => sum + Number(p.valor), 0);
    const totalPendente = pagamentos.filter(p => !p.pago).reduce((sum, p) => sum + Number(p.valor), 0);
    const totalMeses = pagamentos.length;
    const mediaMensal = totalMeses > 0 ? (totalPago + totalPendente) / totalMeses : 0;
    return { totalPago, totalPendente, mediaMensal };
  }, [pagamentos]);

  const handleMarcarPago = async (id: string) => {
    const { error } = await supabase
      .from('fivecard_pagamentos')
      .update({ pago: true, data_pagamento: format(new Date(), 'yyyy-MM-dd') } as any)
      .eq('id', id);

    if (error) {
      toast.error('Erro ao marcar como pago');
      return;
    }

    setPagamentos(prev => prev.map(p => p.id === id ? { ...p, pago: true, data_pagamento: format(new Date(), 'yyyy-MM-dd') } : p));
    toast.success('Pagamento registrado com sucesso!');
  };

  const handleSalvarMes = async (row: HistoryRow) => {
    if (!row.consultor_id || row.consultor_id === 'unknown') {
      toast.error('Não há dados suficientes para salvar');
      return;
    }

    const { data, error } = await supabase
      .from('fivecard_pagamentos')
      .insert({
        mes: row.mes,
        ano: row.ano,
        consultor_id: row.consultor_id,
        consultor_nome: row.consultor_nome,
        valor: row.valor,
        total_matriculas: row.total_matriculas,
      } as any)
      .select()
      .single();

    if (error) {
      toast.error('Erro ao salvar');
      return;
    }

    setPagamentos(prev => [data as FiveCardPagamento, ...prev]);
    toast.success(`${MONTH_NAMES[row.mes - 1]} salvo com sucesso!`);
  };

  const handleSalvarMesAtual = async () => {
    if (!currentMonthData || !currentMonthData.liderId) {
      toast.error('Não há dados suficientes para salvar');
      return;
    }

    const existing = pagamentos.find(p => p.mes === currentMonth && p.ano === currentYear);
    if (existing) {
      const { error } = await supabase
        .from('fivecard_pagamentos')
        .update({
          consultor_id: currentMonthData.liderId,
          consultor_nome: currentMonthData.lider,
          valor: currentMonthData.valor,
          total_matriculas: currentMonthData.total,
        } as any)
        .eq('id', existing.id);

      if (error) {
        toast.error('Erro ao atualizar');
        return;
      }

      setPagamentos(prev => prev.map(p => p.id === existing.id ? {
        ...p,
        consultor_id: currentMonthData.liderId,
        consultor_nome: currentMonthData.lider,
        valor: currentMonthData.valor,
        total_matriculas: currentMonthData.total,
      } : p));
      toast.success('Dados do mês atualizados!');
    } else {
      const { data, error } = await supabase
        .from('fivecard_pagamentos')
        .insert({
          mes: currentMonth,
          ano: currentYear,
          consultor_id: currentMonthData.liderId,
          consultor_nome: currentMonthData.lider,
          valor: currentMonthData.valor,
          total_matriculas: currentMonthData.total,
        } as any)
        .select()
        .single();

      if (error) {
        toast.error('Erro ao salvar');
        return;
      }

      setPagamentos(prev => [data as FiveCardPagamento, ...prev]);
      toast.success('Dados do mês salvos!');
    }
  };

  if (authLoading || !user || !isAdmin) return null;

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-3xl font-bold">
              <CreditCard className="h-8 w-8 text-primary" />
              FiveCard
            </h1>
            <p className="text-muted-foreground">
              Gestão do prêmio mensal dos consultores — R$ 2,50 por matrícula
            </p>
          </div>
        </div>

        {/* Current month card */}
        <Card className="border-2 border-primary/30 bg-gradient-to-r from-primary/5 to-primary/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-primary" />
              Mês Atual — {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </CardTitle>
            <CardDescription>Dados em tempo real do mês vigente</CardDescription>
          </CardHeader>
          <CardContent>
            {currentMonthLoading ? (
              <div className="flex gap-8">
                <Skeleton className="h-16 w-40" />
                <Skeleton className="h-16 w-40" />
                <Skeleton className="h-16 w-40" />
              </div>
            ) : currentMonthData ? (
              <div className="flex flex-wrap items-end gap-8">
                <div>
                  <p className="text-sm text-muted-foreground">Total de Matrículas</p>
                  <p className="text-3xl font-bold">{currentMonthData.total}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Valor Acumulado</p>
                  <p className="text-3xl font-bold text-primary">
                    R$ {currentMonthData.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Líder Atual</p>
                  <p className="text-xl font-semibold">{currentMonthData.lider}</p>
                </div>
                <Button onClick={handleSalvarMesAtual} variant="outline" className="ml-auto">
                  Salvar/Atualizar Mês
                </Button>
              </div>
            ) : (
              <p className="text-muted-foreground">Sem dados disponíveis</p>
            )}
          </CardContent>
        </Card>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <CheckCircle2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Pago</p>
                <p className="text-2xl font-bold">
                  R$ {kpis.totalPago.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
                <Clock className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pendente</p>
                <p className="text-2xl font-bold">
                  R$ {kpis.totalPendente.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Média Mensal</p>
                <p className="text-2xl font-bold">
                  R$ {kpis.mediaMensal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* History table */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Histórico de Pagamentos</CardTitle>
              <CardDescription>Registro mensal do FiveCard (calculado automaticamente)</CardDescription>
            </div>
            <Select value={String(filterYear)} onValueChange={(v) => setFilterYear(parseInt(v))}>
              <SelectTrigger className="w-[100px]">
                <Calendar className="mr-2 h-4 w-4" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[currentYear, currentYear - 1, currentYear - 2].map(y => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            {historyLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : calculatedHistory.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                Nenhum registro para {filterYear}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mês</TableHead>
                    <TableHead>Consultor Vencedor</TableHead>
                    <TableHead className="text-right">Matrículas</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {calculatedHistory.map((row) => (
                    <TableRow key={`${row.ano}-${row.mes}`}>
                      <TableCell className="font-medium">
                        {MONTH_NAMES[row.mes - 1]} {row.ano}
                      </TableCell>
                      <TableCell>{row.consultor_nome}</TableCell>
                      <TableCell className="text-right">{row.total_matriculas}</TableCell>
                      <TableCell className="text-right font-medium">
                        R$ {Number(row.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-center">
                        {!row.saved ? (
                          <Badge variant="outline" className="text-muted-foreground">
                            Não salvo
                          </Badge>
                        ) : row.pago ? (
                          <Badge variant="default" className="bg-primary/10 text-primary">
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Pago
                          </Badge>
                        ) : (
                          <Badge variant="secondary">
                            <Clock className="mr-1 h-3 w-3" />
                            Pendente
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button size="sm" variant="ghost" onClick={() => handleOpenEdit(row)}>
                            <Pencil className="mr-1 h-3 w-3" />
                            Editar
                          </Button>
                          {!row.saved ? (
                            <Button size="sm" variant="outline" onClick={() => handleSalvarMes(row)}>
                              <Save className="mr-1 h-3 w-3" />
                              Salvar
                            </Button>
                          ) : !row.pago ? (
                            <Button size="sm" variant="outline" onClick={() => handleMarcarPago(row.savedId!)}>
                              Marcar como Pago
                            </Button>
                          ) : row.data_pagamento ? (
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(row.data_pagamento + 'T00:00:00'), 'dd/MM/yyyy')}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={!!editingRow} onOpenChange={(open) => !open && setEditingRow(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                Editar — {editingRow ? `${MONTH_NAMES[editingRow.mes - 1]} ${editingRow.ano}` : ''}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Consultor Vencedor</Label>
                <Select value={editConsultorId} onValueChange={setEditConsultorId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um consultor" />
                  </SelectTrigger>
                  <SelectContent>
                    {allConsultores.map(c => (
                      <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Total de Matrículas</Label>
                <Input
                  type="number"
                  min={0}
                  value={editTotalMatriculas}
                  onChange={(e) => handleEditMatriculasChange(Number(e.target.value))}
                />
              </div>
              <div className="space-y-2">
                <Label>Valor (R$)</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={editValor}
                  onChange={(e) => setEditValor(Number(e.target.value))}
                />
                <p className="text-xs text-muted-foreground">
                  Auto-calculado: R$ {(editTotalMatriculas * VALOR_POR_MATRICULA).toFixed(2)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="edit-pago"
                  checked={editPago}
                  onCheckedChange={(v) => setEditPago(!!v)}
                />
                <Label htmlFor="edit-pago">Marcar como Pago</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingRow(null)}>Cancelar</Button>
              <Button onClick={handleSaveEdit} disabled={editSaving}>
                {editSaving ? 'Salvando...' : 'Salvar'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
}
