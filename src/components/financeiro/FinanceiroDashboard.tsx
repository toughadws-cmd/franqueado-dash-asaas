import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { motion } from 'framer-motion';
import { TrendingDown, TrendingUp, AlertTriangle, CalendarCheck, PieChart, BarChart3 } from 'lucide-react';
import { format, endOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

interface FinanceiroDashboardProps {
  receitas: any[];
  despesas: any[];
  onNavigate: (tab: string, filter: string) => void;
  permissions?: {
    recebimentosMes?: boolean;
    resumoMes?: boolean;
    fluxoCaixa?: boolean;
    receitasVsDespesas?: boolean;
    inadimplenciaDetalhes?: boolean;
    topCategorias?: boolean;
    despesasVencidas?: boolean;
    despesasAVencer?: boolean;
  };
}

function getStatus(item: any) {
  const valorPago = Number(item.valor_pago || 0);
  const valor = Number(item.valor);
  if (item.pago || (valorPago >= valor && valor > 0)) return 'pago';
  if (item.data_vencimento < format(new Date(), 'yyyy-MM-dd')) return 'atrasado';
  return 'em_aberto';
}

export function FinanceiroDashboard({ receitas, despesas, onNavigate, permissions }: FinanceiroDashboardProps) {
  const showRecebimentosMes = permissions?.recebimentosMes !== false;
  const showResumoMes = permissions?.resumoMes !== false;
  const showFluxoCaixa = permissions?.fluxoCaixa !== false;
  const showReceitasVsDespesas = permissions?.receitasVsDespesas !== false;
  const showInadimplenciaDetalhes = permissions?.inadimplenciaDetalhes !== false;
  const showTopCategorias = permissions?.topCategorias !== false;
  const showDespesasVencidas = permissions?.despesasVencidas !== false;
  const showDespesasAVencer = permissions?.despesasAVencer !== false;
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const endMonth = format(endOfMonth(today), 'yyyy-MM-dd');

  const receitasVencidas = useMemo(() =>
    receitas.filter(r => getStatus(r) === 'atrasado'),
    [receitas]
  );

  const receitasAVencer = useMemo(() =>
    receitas.filter(r => {
      const s = getStatus(r);
      return s === 'em_aberto' && r.data_vencimento >= todayStr && r.data_vencimento <= endMonth;
    }),
    [receitas, todayStr, endMonth]
  );

  const despesasVencidas = useMemo(() =>
    despesas.filter(d => getStatus(d) === 'atrasado'),
    [despesas]
  );

  const despesasAVencer = useMemo(() =>
    despesas.filter(d => {
      const s = getStatus(d);
      return s === 'em_aberto' && d.data_vencimento >= todayStr && d.data_vencimento <= endMonth;
    }),
    [despesas, todayStr, endMonth]
  );

  const sumSaldo = (items: any[]) =>
    items.reduce((s, i) => s + (Number(i.valor) - Number(i.valor_pago || 0)), 0);

  const receitasMes = useMemo(() =>
    receitas.filter(r => r.data_vencimento >= todayStr.slice(0, 8) + '01' && r.data_vencimento <= endMonth),
    [receitas, todayStr, endMonth]
  );
  const totalMes = receitasMes.reduce((s, r) => s + Number(r.valor), 0);
  const recebidoMes = receitasMes.reduce((s, r) => s + Number(r.valor_pago || 0), 0);
  const percentRecebido = totalMes > 0 ? Math.round((recebidoMes / totalMes) * 100) : 0;

  // Inadimplência rate
  const totalReceitas = receitas.reduce((s, r) => s + Number(r.valor), 0);
  const totalAtrasado = receitasVencidas.reduce((s, r) => s + (Number(r.valor) - Number(r.valor_pago || 0)), 0);
  const taxaInadimplencia = totalReceitas > 0 ? Math.round((totalAtrasado / totalReceitas) * 100) : 0;

  // Cash flow last 6 months — show both predicted (valor) and actual (valor_pago)
  const cashFlowData = useMemo(() => {
    const months: { name: string; receitas: number; despesas: number; saldo: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(today, i);
      const prefix = format(d, 'yyyy-MM');
      const monthName = format(d, 'MMM', { locale: ptBR });
      const recSum = receitas
        .filter(r => r.data_vencimento?.startsWith(prefix))
        .reduce((s, r) => s + Number(r.valor || 0), 0);
      const despSum = despesas
        .filter(dd => dd.data_vencimento?.startsWith(prefix))
        .reduce((s, dd) => s + Number(dd.valor || 0), 0);
      months.push({ name: monthName, receitas: recSum, despesas: despSum, saldo: recSum - despSum });
    }
    return months;
  }, [receitas, despesas]);

  // Top categories by pending amount
  const topCategorias = useMemo(() => {
    const map: Record<string, number> = {};
    receitas.forEach(r => {
      const saldo = Number(r.valor) - Number(r.valor_pago || 0);
      if (saldo > 0) {
        const cat = r.nome_tipo_custom || r.tipo || 'Outros';
        map[cat] = (map[cat] || 0) + saldo;
      }
    });
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = sorted[0]?.[1] || 1;
    return sorted.map(([name, value]) => ({ name, value, percent: Math.round((value / max) * 100) }));
  }, [receitas]);

  const allCards = [
    {
      title: 'Receitas Vencidas',
      value: sumSaldo(receitasVencidas),
      count: receitasVencidas.length,
      icon: AlertTriangle,
      color: 'text-red-500',
      bg: 'bg-red-500/10 dark:bg-red-500/20',
      border: 'border-red-500/20',
      onClick: () => onNavigate('recebimentos', 'vencidas'),
      visible: true,
    },
    {
      title: 'Receitas a Vencer',
      value: sumSaldo(receitasAVencer),
      count: receitasAVencer.length,
      icon: CalendarCheck,
      color: 'text-emerald-500',
      bg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
      border: 'border-emerald-500/20',
      onClick: () => onNavigate('recebimentos', 'a_vencer'),
      visible: true,
    },
    {
      title: 'Despesas Vencidas',
      value: sumSaldo(despesasVencidas),
      count: despesasVencidas.length,
      icon: AlertTriangle,
      color: 'text-red-500',
      bg: 'bg-red-500/10 dark:bg-red-500/20',
      border: 'border-red-500/20',
      onClick: () => onNavigate('despesas', 'vencidas'),
      visible: showDespesasVencidas,
    },
    {
      title: 'Despesas a Vencer',
      value: sumSaldo(despesasAVencer),
      count: despesasAVencer.length,
      icon: CalendarCheck,
      color: 'text-emerald-500',
      bg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
      border: 'border-emerald-500/20',
      onClick: () => onNavigate('despesas', 'a_vencer'),
      visible: showDespesasAVencer,
    },
  ];

  const cards = allCards.filter(c => c.visible);

  const fmtCurrency = (v: number) =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const fmtCurrencyShort = (v: number) => {
    if (v >= 1000) return `R$ ${(v / 1000).toFixed(1)}k`;
    return `R$ ${v.toFixed(0)}`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="rounded-lg border bg-background p-3 shadow-lg text-xs space-y-1">
        <p className="font-medium capitalize">{label}</p>
        {payload.map((p: any, i: number) => (
          <div key={i} className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="text-muted-foreground">{p.name}:</span>
            <span className="font-semibold">{fmtCurrency(p.value)}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className={`grid gap-4 sm:grid-cols-2 ${cards.length > 2 ? 'lg:grid-cols-4' : 'lg:grid-cols-2'}`}>
        {cards.map((card, i) => (
          <motion.div key={card.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Card
              className={`cursor-pointer transition-all hover:scale-[1.02] border ${card.border}`}
              onClick={card.onClick}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {card.title}
                </CardTitle>
                <div className={`rounded-lg p-2 ${card.bg}`}>
                  <card.icon className={`h-4 w-4 ${card.color}`} />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{fmtCurrency(card.value)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {card.count} {card.count === 1 ? 'lançamento' : 'lançamentos'}
                </p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Progress cards */}
      {(showRecebimentosMes || showResumoMes) && (
      <div className="grid gap-4 lg:grid-cols-2">
        {showRecebimentosMes && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-500" />
                Recebimentos do Mês
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span>{fmtCurrency(recebidoMes)} de {fmtCurrency(totalMes)}</span>
                <span className="font-semibold">{percentRecebido}%</span>
              </div>
              <Progress value={percentRecebido} className="h-3" />
            </CardContent>
          </Card>
        </motion.div>
        )}

        {showResumoMes && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-red-500" />
                Resumo do Mês
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Receitas previstas</span>
                <span className="font-medium text-emerald-600">{fmtCurrency(totalMes)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Despesas previstas</span>
                <span className="font-medium text-red-500">
                  {fmtCurrency(despesas.filter(d => d.data_vencimento >= todayStr.slice(0, 8) + '01' && d.data_vencimento <= endMonth).reduce((s, d) => s + Number(d.valor), 0))}
                </span>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        )}
      </div>
      )}

      {/* Analytics section */}
      {(showFluxoCaixa || showReceitasVsDespesas) && (
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Cash flow area chart */}
        {showFluxoCaixa && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-500" />
                Fluxo de Caixa — Últimos 6 meses
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cashFlowData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradReceitas" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gradDespesas" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                    <XAxis dataKey="name" className="text-xs capitalize" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                    <YAxis tickFormatter={fmtCurrencyShort} className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} width={60} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="receitas" name="Receitas" stroke="hsl(var(--chart-2))" fill="url(#gradReceitas)" strokeWidth={2} />
                    <Area type="monotone" dataKey="despesas" name="Despesas" stroke="hsl(var(--chart-1))" fill="url(#gradDespesas)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        )}

        {/* Bar chart receitas vs despesas */}
        {showReceitasVsDespesas && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                Receitas vs Despesas por Mês
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cashFlowData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                    <XAxis dataKey="name" className="text-xs capitalize" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                    <YAxis tickFormatter={fmtCurrencyShort} className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} width={60} />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
                    <Bar dataKey="receitas" name="Receitas" fill="#10b981" radius={[4, 4, 0, 0]} activeBar={{ fill: '#10b981' }} />
                    <Bar dataKey="despesas" name="Despesas" fill="#ef4444" radius={[4, 4, 0, 0]} activeBar={{ fill: '#ef4444' }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        )}
      </div>
      )}

      {/* Bottom analytics row */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Inadimplência card */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <PieChart className="h-4 w-4 text-red-500" />
                Taxa de Inadimplência
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-6">
                <div className="relative h-28 w-28 shrink-0">
                  <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                    <circle cx="50" cy="50" r="42" fill="none" strokeWidth="8" className="stroke-muted" />
                    <circle
                      cx="50" cy="50" r="42" fill="none" strokeWidth="8"
                      className="stroke-red-500"
                      strokeDasharray={`${taxaInadimplencia * 2.64} ${264 - taxaInadimplencia * 2.64}`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-2xl font-bold">{taxaInadimplencia}%</span>
                  </div>
                </div>
                {showInadimplenciaDetalhes && (
                <div className="space-y-2 flex-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total em atraso</span>
                    <span className="font-semibold text-red-500">{fmtCurrency(totalAtrasado)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total receitas</span>
                    <span className="font-semibold">{fmtCurrency(totalReceitas)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Qtd. vencidas</span>
                    <span className="font-semibold">{receitasVencidas.length}</span>
                  </div>
                </div>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Top categories card */}
        {showTopCategorias && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Top Categorias — Valor Pendente
              </CardTitle>
            </CardHeader>
            <CardContent>
              {topCategorias.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">Nenhum valor pendente</p>
              ) : (
                <div className="space-y-3">
                  {topCategorias.map((cat, i) => (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="capitalize text-muted-foreground">{cat.name}</span>
                        <span className="font-semibold">{fmtCurrency(cat.value)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-amber-500"
                          initial={{ width: 0 }}
                          animate={{ width: `${cat.percent}%` }}
                          transition={{ delay: 0.5 + i * 0.08, duration: 0.5 }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
        )}
      </div>
    </div>
  );
}
