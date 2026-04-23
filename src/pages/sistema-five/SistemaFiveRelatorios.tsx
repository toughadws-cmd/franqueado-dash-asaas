import { useEffect, useState } from "react";
import { useSistemaFive } from "@/contexts/SistemaFiveContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Download } from "lucide-react";
import { format, startOfMonth, endOfMonth, eachMonthOfInterval, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function SistemaFiveRelatorios() {
  const { empresaSelecionada } = useSistemaFive();
  const [de, setDe] = useState(format(new Date(new Date().getFullYear(), 0, 1), 'yyyy-MM-dd'));
  const [ate, setAte] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [lancamentos, setLancamentos] = useState<any[]>([]);
  const [allLancamentos, setAllLancamentos] = useState<any[]>([]);
  const [categorias, setCategorias] = useState<any[]>([]);
  const [catFilter, setCatFilter] = useState('todas');

  const fetchData = async () => {
    if (!empresaSelecionada) return;
    const eid = empresaSelecionada.id;
    const [l, all, c] = await Promise.all([
      supabase.from('sf_lancamentos').select('*').eq('empresa_id', eid).eq('status', 'pago').gte('data_pagamento', de).lte('data_pagamento', ate),
      supabase.from('sf_lancamentos').select('*').eq('empresa_id', eid),
      supabase.from('sf_categorias').select('*').eq('empresa_id', eid),
    ]);
    setLancamentos(l.data || []);
    setAllLancamentos(all.data || []);
    setCategorias(c.data || []);
  };

  useEffect(() => { fetchData(); }, [empresaSelecionada, de, ate]);

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const filteredLanc = catFilter === 'todas' ? lancamentos : lancamentos.filter(l => l.categoria_id === catFilter);
  const receitas = filteredLanc.filter(l => l.tipo === 'receber');
  const despesas = filteredLanc.filter(l => l.tipo === 'pagar');
  const totalReceitas = receitas.reduce((s, l) => s + Number(l.valor), 0);
  const totalDespesas = despesas.reduce((s, l) => s + Number(l.valor), 0);
  const resultado = totalReceitas - totalDespesas;

  const dreByCategory = (tipo: string) => {
    const items = filteredLanc.filter(l => l.tipo === (tipo === 'receita' ? 'receber' : 'pagar'));
    const map: Record<string, number> = {};
    items.forEach(l => {
      const cat = categorias.find(c => c.id === l.categoria_id)?.nome || 'Sem categoria';
      map[cat] = (map[cat] || 0) + Number(l.valor);
    });
    return Object.entries(map).map(([nome, valor]) => ({ nome, valor, pct: totalReceitas + totalDespesas > 0 ? (valor / (tipo === 'receita' ? totalReceitas : totalDespesas) * 100) : 0 })).sort((a, b) => b.valor - a.valor);
  };

  // Fluxo de caixa
  const months = eachMonthOfInterval({ start: parseISO(de), end: parseISO(ate) });
  const fluxoData = months.map(m => {
    const start = format(startOfMonth(m), 'yyyy-MM-dd');
    const end = format(endOfMonth(m), 'yyyy-MM-dd');
    const rec = filteredLanc.filter(l => l.tipo === 'receber' && l.data_pagamento >= start && l.data_pagamento <= end).reduce((s, l) => s + Number(l.valor), 0);
    const desp = filteredLanc.filter(l => l.tipo === 'pagar' && l.data_pagamento >= start && l.data_pagamento <= end).reduce((s, l) => s + Number(l.valor), 0);
    return { mes: format(m, 'MMM/yy', { locale: ptBR }), receitas: rec, despesas: desp, saldo: rec - desp };
  });

  // Aging report
  const hoje = format(new Date(), 'yyyy-MM-dd');
  const vencidos = allLancamentos.filter(l => l.status !== 'pago' && l.data_vencimento < hoje);
  const calcDays = (venc: string) => Math.floor((new Date().getTime() - new Date(venc).getTime()) / (1000 * 60 * 60 * 24));

  const aging = {
    '1-30': vencidos.filter(l => { const d = calcDays(l.data_vencimento); return d >= 1 && d <= 30; }),
    '31-60': vencidos.filter(l => { const d = calcDays(l.data_vencimento); return d >= 31 && d <= 60; }),
    '61-90': vencidos.filter(l => { const d = calcDays(l.data_vencimento); return d >= 61 && d <= 90; }),
    '90+': vencidos.filter(l => calcDays(l.data_vencimento) > 90),
  };

  const agingTotal = (items: any[]) => items.reduce((s, l) => s + (Number(l.valor) - Number(l.valor_pago || 0)), 0);

  const exportCSV = (data: any[], filename: string) => {
    const header = 'Período,Receitas,Despesas,Saldo\n';
    const rows = data.map(r => `"${r.mes}",${r.receitas},${r.despesas},${r.saldo}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  };

  if (!empresaSelecionada) return <p className="text-muted-foreground p-4">Selecione uma empresa.</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-foreground">Relatórios</h2>
      <div className="flex flex-wrap gap-3 items-end">
        <div><Label>De</Label><Input type="date" value={de} onChange={e => setDe(e.target.value)} /></div>
        <div><Label>Até</Label><Input type="date" value={ate} onChange={e => setAte(e.target.value)} /></div>
        <div>
          <Label>Categoria</Label>
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="Todas" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              {categorias.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="dre">
        <TabsList>
          <TabsTrigger value="dre">DRE</TabsTrigger>
          <TabsTrigger value="fluxo">Fluxo de Caixa</TabsTrigger>
          <TabsTrigger value="aging">Aging Report</TabsTrigger>
        </TabsList>

        <TabsContent value="dre" className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Demonstrativo de Resultados</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-green-600 mb-2">Receitas — {fmt(totalReceitas)}</h4>
                <Table><TableBody>
                  {dreByCategory('receita').map(c => (
                    <TableRow key={c.nome}>
                      <TableCell>{c.nome}</TableCell>
                      <TableCell className="text-right font-medium">{fmt(c.valor)}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground w-16">{c.pct.toFixed(1)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody></Table>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-destructive mb-2">Despesas — {fmt(totalDespesas)}</h4>
                <Table><TableBody>
                  {dreByCategory('despesa').map(c => (
                    <TableRow key={c.nome}>
                      <TableCell>{c.nome}</TableCell>
                      <TableCell className="text-right font-medium">{fmt(c.valor)}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground w-16">{c.pct.toFixed(1)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody></Table>
              </div>
              <div className="pt-3 border-t border-border">
                <div className="flex justify-between"><span className="text-muted-foreground">Margem</span><span className="text-sm">{totalReceitas > 0 ? ((resultado / totalReceitas) * 100).toFixed(1) : 0}%</span></div>
                <div className="flex justify-between mt-1">
                  <span className="font-semibold">Resultado Líquido</span>
                  <span className={`font-bold text-lg ${resultado >= 0 ? 'text-green-600' : 'text-destructive'}`}>{fmt(resultado)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fluxo" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" onClick={() => exportCSV(fluxoData, 'fluxo-caixa.csv')}>
              <Download className="h-4 w-4 mr-1" /> CSV
            </Button>
          </div>
          <Card>
            <CardHeader><CardTitle className="text-base">Fluxo de Caixa por Período</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={fluxoData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="mes" className="text-xs" />
                  <YAxis className="text-xs" tickFormatter={v => `R$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: number) => fmt(v)} />
                  <Bar dataKey="receitas" fill="hsl(var(--primary))" name="Receitas" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="despesas" fill="hsl(var(--destructive))" name="Despesas" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card><CardContent className="p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Mês</TableHead><TableHead className="text-right">Receitas</TableHead><TableHead className="text-right">Despesas</TableHead><TableHead className="text-right">Saldo</TableHead></TableRow></TableHeader>
              <TableBody>
                {fluxoData.map(m => (
                  <TableRow key={m.mes}>
                    <TableCell>{m.mes}</TableCell>
                    <TableCell className="text-right text-green-600">{fmt(m.receitas)}</TableCell>
                    <TableCell className="text-right text-destructive">{fmt(m.despesas)}</TableCell>
                    <TableCell className={`text-right font-semibold ${m.saldo >= 0 ? 'text-green-600' : 'text-destructive'}`}>{fmt(m.saldo)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="aging" className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Aging Report — Contas Vencidas</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                {Object.entries(aging).map(([range, items]) => (
                  <div key={range} className="p-3 rounded-md bg-muted/50 text-center">
                    <p className="text-xs text-muted-foreground mb-1">{range} dias</p>
                    <p className="text-lg font-bold text-destructive">{fmt(agingTotal(items))}</p>
                    <p className="text-xs text-muted-foreground">{items.length} lançamento(s)</p>
                  </div>
                ))}
              </div>
              <Table>
                <TableHeader><TableRow><TableHead>Descrição</TableHead><TableHead>Tipo</TableHead><TableHead>Valor</TableHead><TableHead>Restante</TableHead><TableHead>Vencimento</TableHead><TableHead>Dias</TableHead></TableRow></TableHeader>
                <TableBody>
                  {vencidos.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhuma conta vencida 🎉</TableCell></TableRow>
                  ) : vencidos.sort((a, b) => a.data_vencimento.localeCompare(b.data_vencimento)).map(l => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium">{l.descricao}</TableCell>
                      <TableCell><Badge variant="secondary">{l.tipo === 'receber' ? 'Receber' : 'Pagar'}</Badge></TableCell>
                      <TableCell>{fmt(Number(l.valor))}</TableCell>
                      <TableCell className="text-destructive font-medium">{fmt(Number(l.valor) - Number(l.valor_pago || 0))}</TableCell>
                      <TableCell className="text-xs">{l.data_vencimento}</TableCell>
                      <TableCell className="text-xs font-semibold text-destructive">{calcDays(l.data_vencimento)}d</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
