import { useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { AnimatedChartDefs } from "./AnimatedChartDefs";

interface PagamentoData {
  consultor_id: string;
  mes: number;
  ano: number;
  valor_total: number;
  pago: boolean;
}

interface Props {
  pagamentos: PagamentoData[];
  getConsultorNome: (id: string) => string;
  year: number;
}

const MONTHS_SHORT = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(280, 70%, 55%)",
  "hsl(200, 80%, 50%)",
  "hsl(150, 60%, 45%)",
  "hsl(30, 85%, 55%)",
  "hsl(340, 70%, 50%)",
];

const gradients = [
  { id: "comissaoBar", start: "hsl(270, 80%, 50%)", end: "hsl(280, 90%, 40%)", glow: "hsl(275, 95%, 65%)" },
];

const formatCurrency = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function ComissaoEvolutionChart({ pagamentos, getConsultorNome, year }: Props) {
  const monthlyData = useMemo(() => {
    const yearData = pagamentos.filter(p => p.ano === year);
    return Array.from({ length: 12 }, (_, i) => {
      const monthPagamentos = yearData.filter(p => p.mes === i + 1);
      const pago = monthPagamentos.filter(p => p.pago).reduce((s, p) => s + p.valor_total, 0);
      const pendente = monthPagamentos.filter(p => !p.pago).reduce((s, p) => s + p.valor_total, 0);
      return { name: MONTHS_SHORT[i], pago, pendente, total: pago + pendente };
    });
  }, [pagamentos, year]);

  const consultorData = useMemo(() => {
    const yearData = pagamentos.filter(p => p.ano === year);
    const map: Record<string, number> = {};
    yearData.forEach(p => {
      map[p.consultor_id] = (map[p.consultor_id] || 0) + p.valor_total;
    });
    return Object.entries(map)
      .map(([id, value]) => ({ name: getConsultorNome(id), value }))
      .filter(d => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [pagamentos, year, getConsultorNome]);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Monthly Evolution Bar Chart */}
      <div className="rounded-xl border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3">Evolução Mensal — {year}</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthlyData} barGap={2}>
            <AnimatedChartDefs gradients={gradients} />
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.4} />
            <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `R$${(v / 1000).toFixed(0)}k`} />
            <Tooltip
              formatter={(value: number) => formatCurrency(value)}
              contentStyle={{
                backgroundColor: "hsl(var(--popover))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
                color: "hsl(var(--popover-foreground))",
              }}
              labelStyle={{ color: "hsl(var(--popover-foreground))" }}
            />
            <Bar dataKey="pago" name="Pago" fill="hsl(150, 60%, 45%)" radius={[4, 4, 0, 0]} stackId="a" />
            <Bar dataKey="pendente" name="Pendente" fill="hsl(40, 85%, 55%)" radius={[4, 4, 0, 0]} stackId="a" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Consultant Distribution Pie Chart */}
      <div className="rounded-xl border bg-card p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3">Distribuição por Consultor — {year}</h3>
        {consultorData.length === 0 ? (
          <div className="flex items-center justify-center h-[260px] text-muted-foreground text-sm">Sem dados</div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={consultorData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={90}
                paddingAngle={3}
                dataKey="value"
                nameKey="name"
                stroke="none"
              >
                {consultorData.map((_, index) => (
                  <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number) => formatCurrency(value)}
                contentStyle={{
                  backgroundColor: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                  color: "hsl(var(--popover-foreground))",
                }}
              />
              <Legend
                formatter={(value) => <span style={{ color: "hsl(var(--foreground))", fontSize: 12 }}>{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
