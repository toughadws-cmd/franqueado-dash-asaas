import { useEffect, useState } from "react";
import { useSistemaFive } from "@/contexts/SistemaFiveContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, TrendingDown, TrendingUp, Wallet, AlertTriangle, CheckCircle } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";

export default function SistemaFiveDashboard() {
  const { empresaSelecionada } = useSistemaFive();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ saldo: 0, aPagar: 0, aReceber: 0, fluxo: 0, vencidos: 0, recebidoMes: 0, metaMes: 0 });
  const [chartData, setChartData] = useState<any[]>([]);
  const [recentes, setRecentes] = useState<any[]>([]);
  const [topCats, setTopCats] = useState<any[]>([]);

  useEffect(() => {
    if (!empresaSelecionada) return;
    const empresaId = empresaSelecionada.id;

    const fetchData = async () => {
      const hoje = new Date();
      const hojeStr = format(hoje, 'yyyy-MM-dd');
      const em30 = new Date(hoje); em30.setDate(em30.getDate() + 30);
      const mesStart = format(startOfMonth(hoje), 'yyyy-MM-dd');
      const mesEnd = format(endOfMonth(hoje), 'yyyy-MM-dd');

      const [contasRes, allLanc] = await Promise.all([
        supabase.from('sf_contas_bancarias').select('saldo_atual').eq('empresa_id', empresaId).eq('ativa', true),
        supabase.from('sf_lancamentos').select('*').eq('empresa_id', empresaId),
      ]);

      const contas = contasRes.data || [];
      const lancamentos = allLanc.data || [];
      const saldo = contas.reduce((s, c) => s + Number(c.saldo_atual), 0);

      const pagar = lancamentos.filter(l => l.tipo === 'pagar' && l.status !== 'pago' && l.data_vencimento >= hojeStr && l.data_vencimento <= format(em30, 'yyyy-MM-dd'));
      const receber = lancamentos.filter(l => l.tipo === 'receber' && l.status !== 'pago' && l.data_vencimento >= hojeStr && l.data_vencimento <= format(em30, 'yyyy-MM-dd'));
      const vencidos = lancamentos.filter(l => l.status !== 'pago' && l.data_vencimento < hojeStr);

      const aPagar = pagar.reduce((s, l) => s + Number(l.valor), 0);
      const aReceber = receber.reduce((s, l) => s + Number(l.valor), 0);
      const totalVencido = vencidos.reduce((s, l) => s + (Number(l.valor) - Number(l.valor_pago || 0)), 0);

      // Recebido no mês
      const recebidoMes = lancamentos
        .filter(l => l.tipo === 'receber' && l.status === 'pago' && l.data_pagamento >= mesStart && l.data_pagamento <= mesEnd)
        .reduce((s, l) => s + Number(l.valor_pago || l.valor), 0);
      const metaMes = lancamentos
        .filter(l => l.tipo === 'receber' && l.data_vencimento >= mesStart && l.data_vencimento <= mesEnd)
        .reduce((s, l) => s + Number(l.valor), 0);

      setStats({ saldo, aPagar, aReceber, fluxo: saldo + aReceber - aPagar, vencidos: totalVencido, recebidoMes, metaMes });

      // Top categorias
      const catMap: Record<string, number> = {};
      const { data: cats } = await supabase.from('sf_categorias').select('*').eq('empresa_id', empresaId);
      lancamentos.filter(l => l.tipo === 'pagar' && l.data_pagamento >= mesStart).forEach(l => {
        const catName = (cats || []).find(c => c.id === l.categoria_id)?.nome || 'Sem categoria';
        catMap[catName] = (catMap[catName] || 0) + Number(l.valor);
      });
      setTopCats(Object.entries(catMap).map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 5));

      // Chart: últimos 6 meses
      const months: any[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = subMonths(hoje, i);
        const start = format(startOfMonth(d), 'yyyy-MM-dd');
        const end = format(endOfMonth(d), 'yyyy-MM-dd');
        const rec = lancamentos.filter(l => l.tipo === 'receber' && l.status === 'pago' && l.data_pagamento >= start && l.data_pagamento <= end).reduce((s, l) => s + Number(l.valor), 0);
        const desp = lancamentos.filter(l => l.tipo === 'pagar' && l.status === 'pago' && l.data_pagamento >= start && l.data_pagamento <= end).reduce((s, l) => s + Number(l.valor), 0);
        months.push({ mes: format(d, 'MMM', { locale: ptBR }), receitas: rec, despesas: desp });
      }
      setChartData(months);

      // Recentes
      const recentesData = [...lancamentos].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);
      setRecentes(recentesData);
    };

    fetchData();
  }, [empresaSelecionada]);

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const COLORS = ['hsl(var(--destructive))', 'hsl(var(--primary))'];
  const inadData = [
    { name: 'Vencido', value: stats.vencidos },
    { name: 'A receber', value: Math.max(0, stats.aReceber) },
  ];

  if (!empresaSelecionada) {
    return <div className="flex items-center justify-center h-64"><p className="text-muted-foreground">Crie uma empresa para começar.</p></div>;
  }

  const progressPercent = stats.metaMes > 0 ? Math.min(100, (stats.recebidoMes / stats.metaMes) * 100) : 0;
  const maxCat = topCats[0]?.valor || 1;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-foreground">Dashboard — {empresaSelecionada.nome}</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Saldo Total", value: stats.saldo, icon: Wallet, color: "text-primary", link: "/sistema-five/contas" },
          { label: "A Pagar (30d)", value: stats.aPagar, icon: TrendingDown, color: "text-destructive", link: "/sistema-five/financeiro" },
          { label: "A Receber (30d)", value: stats.aReceber, icon: TrendingUp, color: "text-green-500", link: "/sistema-five/financeiro" },
          { label: "Vencidos", value: stats.vencidos, icon: AlertTriangle, color: "text-amber-500", link: "/sistema-five/financeiro" },
        ].map((kpi, i) => (
          <motion.div key={kpi.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate(kpi.link)}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">{kpi.label}</p>
                    <p className={`text-xl font-bold ${kpi.color}`}>{fmt(kpi.value)}</p>
                  </div>
                  <kpi.icon className={`h-8 w-8 ${kpi.color} opacity-30`} />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Receitas vs Despesas */}
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Receitas vs Despesas</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="mes" className="text-xs" />
                <YAxis className="text-xs" tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <Area type="monotone" dataKey="receitas" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} name="Receitas" />
                <Area type="monotone" dataKey="despesas" stroke="hsl(var(--destructive))" fill="hsl(var(--destructive))" fillOpacity={0.3} name="Despesas" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Inadimplência donut */}
        <Card>
          <CardHeader><CardTitle className="text-base">Inadimplência</CardTitle></CardHeader>
          <CardContent className="flex flex-col items-center">
            <ResponsiveContainer width={160} height={160}>
              <PieChart>
                <Pie data={inadData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" strokeWidth={0}>
                  {inadData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="text-center mt-2 space-y-1">
              <p className="text-xs"><span className="text-destructive">●</span> Vencido: {fmt(stats.vencidos)}</p>
              <p className="text-xs"><span className="text-primary">●</span> A receber: {fmt(stats.aReceber)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Progresso do mês */}
        <Card>
          <CardHeader><CardTitle className="text-base">Recebimentos do Mês</CardTitle></CardHeader>
          <CardContent>
            <div className="flex justify-between text-sm mb-2">
              <span className="text-muted-foreground">Recebido</span>
              <span className="font-semibold">{fmt(stats.recebidoMes)} / {fmt(stats.metaMes)}</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <motion.div className="h-full bg-primary rounded-full" initial={{ width: 0 }} animate={{ width: `${progressPercent}%` }} transition={{ duration: 1, ease: "easeOut" }} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">{progressPercent.toFixed(0)}% do previsto</p>
          </CardContent>
        </Card>

        {/* Top categorias */}
        <Card>
          <CardHeader><CardTitle className="text-base">Top Categorias (Despesas)</CardTitle></CardHeader>
          <CardContent>
            {topCats.length === 0 ? <p className="text-sm text-muted-foreground">Sem dados</p> : (
              <div className="space-y-2">
                {topCats.map((c, i) => (
                  <motion.div key={c.nome} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}>
                    <div className="flex justify-between text-xs mb-1">
                      <span>{c.nome}</span>
                      <span className="text-muted-foreground">{fmt(c.valor)}</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${(c.valor / maxCat) * 100}%` }} />
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transações recentes */}
      <Card>
        <CardHeader><CardTitle className="text-base">Últimas transações</CardTitle></CardHeader>
        <CardContent>
          {recentes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma transação registrada.</p>
          ) : (
            <div className="space-y-2">
              {recentes.map((l: any) => (
                <div key={l.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div>
                    <p className="text-sm font-medium text-foreground">{l.descricao}</p>
                    <p className="text-xs text-muted-foreground">
                      {l.tipo === 'receber' ? 'Receita' : 'Despesa'} · {l.status}
                    </p>
                  </div>
                  <span className={`text-sm font-semibold ${l.tipo === 'receber' ? 'text-green-500' : 'text-destructive'}`}>
                    {l.tipo === 'receber' ? '+' : '-'}{fmt(Number(l.valor))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
