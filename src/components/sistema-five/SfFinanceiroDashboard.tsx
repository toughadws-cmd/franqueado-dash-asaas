import { Card, CardContent } from '@/components/ui/card';
import { DollarSign, TrendingDown, TrendingUp, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { format } from 'date-fns';

interface SfFinanceiroDashboardProps {
  lancamentos: any[];
  categorias: any[];
}

export function SfFinanceiroDashboard({ lancamentos, categorias }: SfFinanceiroDashboardProps) {
  const hoje = format(new Date(), 'yyyy-MM-dd');

  const totalReceber = lancamentos.filter(l => l.tipo === 'receber').reduce((s, l) => s + Number(l.valor), 0);
  const totalPagar = lancamentos.filter(l => l.tipo === 'pagar').reduce((s, l) => s + Number(l.valor), 0);
  const totalRecebido = lancamentos.filter(l => l.tipo === 'receber' && l.status === 'pago').reduce((s, l) => s + Number(l.valor_pago || l.valor), 0);
  const totalPago = lancamentos.filter(l => l.tipo === 'pagar' && l.status === 'pago').reduce((s, l) => s + Number(l.valor_pago || l.valor), 0);

  const vencidos = lancamentos.filter(l => l.status !== 'pago' && l.data_vencimento < hoje);
  const totalVencido = vencidos.reduce((s, l) => s + (Number(l.valor) - Number(l.valor_pago || 0)), 0);

  const pendentes = lancamentos.filter(l => l.status !== 'pago' && l.data_vencimento >= hoje);
  const totalPendente = pendentes.reduce((s, l) => s + (Number(l.valor) - Number(l.valor_pago || 0)), 0);

  const taxaInadimplencia = totalReceber > 0
    ? (vencidos.filter(l => l.tipo === 'receber').reduce((s, l) => s + Number(l.valor), 0) / totalReceber * 100)
    : 0;

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Top categorias despesa
  const catMap: Record<string, number> = {};
  lancamentos.filter(l => l.tipo === 'pagar').forEach(l => {
    const catName = categorias.find(c => c.id === l.categoria_id)?.nome || 'Sem categoria';
    catMap[catName] = (catMap[catName] || 0) + Number(l.valor);
  });
  const topCategorias = Object.entries(catMap).map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 5);
  const maxCat = topCategorias[0]?.valor || 1;

  // Inadimplência donut
  const inadData = [
    { name: 'Vencido', value: totalVencido },
    { name: 'Em dia', value: Math.max(0, totalPendente) },
  ];
  const COLORS = ['hsl(var(--destructive))', 'hsl(var(--primary))'];

  const kpis = [
    { label: 'Total a Receber', value: totalReceber, icon: TrendingUp, color: 'text-green-500' },
    { label: 'Total a Pagar', value: totalPagar, icon: TrendingDown, color: 'text-destructive' },
    { label: 'Recebido', value: totalRecebido, icon: CheckCircle, color: 'text-emerald-600' },
    { label: 'Vencido', value: totalVencido, icon: AlertTriangle, color: 'text-amber-500' },
    { label: 'Pendente', value: totalPendente, icon: Clock, color: 'text-blue-500' },
    { label: 'Resultado', value: totalRecebido - totalPago, icon: DollarSign, color: totalRecebido - totalPago >= 0 ? 'text-green-500' : 'text-destructive' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpis.map(kpi => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
                <span className="text-xs text-muted-foreground">{kpi.label}</span>
              </div>
              <p className={`text-lg font-bold ${kpi.color}`}>{fmt(kpi.value)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4">
            <h4 className="text-sm font-semibold mb-3">Inadimplência</h4>
            <div className="flex items-center gap-4">
              <ResponsiveContainer width={120} height={120}>
                <PieChart>
                  <Pie data={inadData} cx="50%" cy="50%" innerRadius={35} outerRadius={55} dataKey="value" strokeWidth={0}>
                    {inadData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1">
                <p className="text-2xl font-bold text-destructive">{taxaInadimplencia.toFixed(1)}%</p>
                <p className="text-xs text-muted-foreground">Taxa de inadimplência</p>
                <p className="text-xs"><span className="text-destructive">●</span> Vencido: {fmt(totalVencido)}</p>
                <p className="text-xs"><span className="text-primary">●</span> Em dia: {fmt(totalPendente)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <h4 className="text-sm font-semibold mb-3">Top Categorias (Despesas)</h4>
            {topCategorias.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem dados</p>
            ) : (
              <div className="space-y-2">
                {topCategorias.map(c => (
                  <div key={c.nome}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-foreground">{c.nome}</span>
                      <span className="text-muted-foreground">{fmt(c.valor)}</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(c.valor / maxCat) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
