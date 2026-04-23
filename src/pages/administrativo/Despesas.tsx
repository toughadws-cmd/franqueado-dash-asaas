import { useState, useMemo, useEffect } from 'react';
import { AdministrativoLayout } from '@/components/layout/AdministrativoLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { useDespesas } from '@/hooks/useDespesas';
import { useReceitas } from '@/hooks/useReceitas';
import { useAuth } from '@/contexts/AuthContext';
import { AdminFilters, useAdminFilter } from '@/components/administrativo/AdminFilters';
import { useEscolas } from '@/hooks/useEscolas';
import { motion } from 'framer-motion';
import { Plus, Wallet, Lock, Shuffle, Users, Megaphone } from 'lucide-react';

const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

export default function Despesas() {
  const now = new Date();
  const [selectedMes, setSelectedMes] = useState(now.getMonth() + 1);
  const [selectedAno, setSelectedAno] = useState(now.getFullYear());
  const [activeType, setActiveType] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const { despesas, createDespesa } = useDespesas();
  const { receitas } = useReceitas();
  const { escolaIds, isAdmin } = useAuth();
  const [escolaFilter, setEscolaFilter] = useState(() => escolaIds?.length ? escolaIds[0] : 'all');
  const [regiaoFilter, setRegiaoFilter] = useState('all');
  const { filterByEscola } = useAdminFilter(escolaFilter, regiaoFilter);
  const { escolas } = useEscolas();

  useEffect(() => {
    if (escolaFilter === 'all' && escolas.length > 0) {
      const ativas = escolas.filter(e => e.ativa);
      if (ativas.length > 0) setEscolaFilter(ativas[0].id);
    }
  }, [escolas]);

  const [form, setForm] = useState({ tipo: 'variavel', nome: '', valor: '', recorrente: false, total_parcelas: '', data_vencimento: '', observacoes: '', frequencia_recorrencia: 'mensal', favorecido: '' });

  const despesasFiltradas = useMemo(() => filterByEscola(despesas), [despesas, filterByEscola]);
  const receitasFiltradas = useMemo(() => filterByEscola(receitas), [receitas, filterByEscola]);

  const despesasMes = useMemo(() =>
    despesasFiltradas.filter(d => d.mes_referencia === selectedMes && d.ano_referencia === selectedAno),
    [despesasFiltradas, selectedMes, selectedAno]);

  const receitaTotal = useMemo(() =>
    receitasFiltradas.filter(r => r.mes_referencia === selectedMes && r.ano_referencia === selectedAno).reduce((s, r) => s + Number(r.valor), 0),
    [receitasFiltradas, selectedMes, selectedAno]);

  const despesaTotal = useMemo(() => despesasMes.reduce((s, d) => s + Number(d.valor), 0), [despesasMes]);
  const fixas = useMemo(() => despesasMes.filter(d => d.tipo === 'fixa'), [despesasMes]);
  const variaveis = useMemo(() => despesasMes.filter(d => d.tipo === 'variavel'), [despesasMes]);
  const folha = useMemo(() => despesasMes.filter(d => d.tipo === 'folha_pagamento').reduce((s, d) => s + Number(d.valor), 0), [despesasMes]);
  const marketing = useMemo(() => despesasMes.filter(d => d.tipo === 'marketing').reduce((s, d) => s + Number(d.valor), 0), [despesasMes]);
  const marketingPercent = receitaTotal > 0 ? (marketing / receitaTotal) * 100 : 0;
  const marketingStatus = marketingPercent <= 4 ? { label: 'Ruim', color: 'text-red-500' } : marketingPercent <= 8 ? { label: 'Bom', color: 'text-amber-500' } : { label: 'Ótimo', color: 'text-emerald-500' };

  const cards = [
    { key: 'total', label: 'Despesas Totais', value: `R$ ${despesaTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, icon: Wallet },
    { key: 'fixa', label: 'Despesas Fixas', value: `R$ ${fixas.reduce((s, d) => s + Number(d.valor), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, icon: Lock, count: fixas.length },
    { key: 'variavel', label: 'Despesas Variáveis', value: `R$ ${variaveis.reduce((s, d) => s + Number(d.valor), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, icon: Shuffle, count: variaveis.length },
    { key: 'folha_pagamento', label: 'Folha de Pagamento', value: `R$ ${folha.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, icon: Users },
  ];

  const filteredByType = useMemo(() => {
    if (activeType === 'total') return despesasMes;
    return despesasMes.filter(d => d.tipo === activeType);
  }, [despesasMes, activeType]);

  const handleCreate = () => {
    if (!escolaIds?.[0] || !form.nome || !form.valor || !form.data_vencimento) return;
    const baseDate = new Date(form.data_vencimento + 'T12:00:00');
    let totalParcelas = 1;
    if (form.recorrente) {
      totalParcelas = form.frequencia_recorrencia === 'semanal' ? 52 : 12;
    } else if (form.total_parcelas) {
      totalParcelas = Number(form.total_parcelas);
    }

    for (let i = 0; i < totalParcelas; i++) {
      const venc = new Date(baseDate);
      if (form.recorrente && form.frequencia_recorrencia === 'semanal') {
        venc.setDate(venc.getDate() + i * 7);
      } else {
        venc.setMonth(venc.getMonth() + i);
      }
      const vencStr = venc.toISOString().split('T')[0];
      const mesRef = venc.getMonth() + 1;
      const anoRef = venc.getFullYear();
      createDespesa.mutate({
        escola_id: escolaIds[0],
        tipo: form.tipo as any,
        nome: form.nome,
        valor: Number(form.valor),
        recorrente: form.recorrente,
        total_parcelas: totalParcelas > 1 ? totalParcelas : undefined,
        parcela_atual: totalParcelas > 1 ? i + 1 : undefined,
        data_vencimento: vencStr,
        mes_referencia: mesRef,
        ano_referencia: anoRef,
        observacoes: form.observacoes || undefined,
        favorecido: form.favorecido || undefined,
      } as any);
    }
    setShowCreate(false);
    setForm({ tipo: 'variavel', nome: '', valor: '', recorrente: false, total_parcelas: '', data_vencimento: '', observacoes: '', frequencia_recorrencia: 'mensal', favorecido: '' });
  };

  return (
    <AdministrativoLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Despesas</h1>
            <p className="text-muted-foreground text-sm">Controle de despesas fixas, variáveis e marketing</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <AdminFilters
              escolaFilter={escolaFilter} onEscolaChange={setEscolaFilter}
              regiaoFilter={regiaoFilter} onRegiaoChange={setRegiaoFilter}
            />
            <Select value={String(selectedMes)} onValueChange={v => setSelectedMes(Number(v))}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>{MESES.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={String(selectedAno)} onValueChange={v => setSelectedAno(Number(v))}>
              <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
              <SelectContent>{[2024, 2025, 2026, 2027].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
            </Select>
            <Button onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />Nova Despesa</Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card, i) => (
            <motion.div key={card.key} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="cursor-pointer" onClick={() => setActiveType(card.key)}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{card.label}</CardTitle>
                  <card.icon className="h-4 w-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{card.value}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Marketing card */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-violet-500" />
                <CardTitle className="text-base">Despesas de Marketing</CardTitle>
              </div>
              <Badge className={marketingStatus.color}>{marketingStatus.label}</Badge>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>R$ {marketing.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} de R$ {receitaTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                <span className="font-semibold">{marketingPercent.toFixed(1)}%</span>
              </div>
              <Progress value={Math.min(marketingPercent, 12) / 12 * 100} className="h-3" />
              <p className="text-xs text-muted-foreground">0-4% Ruim · 5-8% Bom · 9-12% Ótimo</p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Detail dialog */}
        <Dialog open={!!activeType} onOpenChange={o => !o && setActiveType(null)}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-auto">
            <DialogHeader><DialogTitle>{cards.find(c => c.key === activeType)?.label || 'Despesas'}</DialogTitle></DialogHeader>
            {filteredByType.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma despesa nesta categoria.</p>
            ) : (
              <Table>
                <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Valor</TableHead><TableHead>Vencimento</TableHead><TableHead>Pago</TableHead></TableRow></TableHeader>
                <TableBody>
                  {filteredByType.map(d => (
                    <TableRow key={d.id}>
                      <TableCell>{d.nome}</TableCell>
                      <TableCell>R$ {Number(d.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                      <TableCell>{d.data_vencimento}</TableCell>
                      <TableCell><Badge variant={d.pago ? 'default' : 'secondary'}>{d.pago ? 'Sim' : 'Não'}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DialogContent>
        </Dialog>

        {/* Create dialog */}
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Despesa</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Tipo</Label>
                <Select value={form.tipo} onValueChange={v => setForm(f => ({ ...f, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixa">Fixa</SelectItem>
                    <SelectItem value="variavel">Variável</SelectItem>
                    <SelectItem value="folha_pagamento">Folha de Pagamento</SelectItem>
                    <SelectItem value="marketing">Marketing</SelectItem>
                    <SelectItem value="imposto">Imposto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Nome</Label>
                <Input value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} />
              </div>
              <div>
                <Label>Valor (R$)</Label>
                <Input type="number" value={form.valor} onChange={e => setForm(f => ({ ...f, valor: e.target.value }))} />
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={form.recorrente} onCheckedChange={v => setForm(f => ({ ...f, recorrente: v }))} />
                <Label>Recorrente</Label>
              </div>
              {form.recorrente && (
                <div>
                  <Label>Frequência</Label>
                  <Select value={form.frequencia_recorrencia} onValueChange={v => setForm(f => ({ ...f, frequencia_recorrencia: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="mensal">Mensal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              {!form.recorrente && (
                <div>
                  <Label>Total de Parcelas</Label>
                  <Input type="number" value={form.total_parcelas} onChange={e => setForm(f => ({ ...f, total_parcelas: e.target.value }))} placeholder="Deixe vazio para pagamento único" />
                </div>
              )}
              <div>
                <Label>Data Vencimento</Label>
                <Input type="date" value={form.data_vencimento} onChange={e => setForm(f => ({ ...f, data_vencimento: e.target.value }))} />
              </div>
              <div>
                <Label>Observações</Label>
                <Input value={form.observacoes} onChange={e => setForm(f => ({ ...f, observacoes: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancelar</Button>
              <Button onClick={handleCreate} disabled={createDespesa.isPending}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdministrativoLayout>
  );
}
