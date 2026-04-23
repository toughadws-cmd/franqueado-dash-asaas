import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend } from 'recharts';
import { useMetas } from '@/hooks/useMetas';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

interface ChartDataPoint {
  dia: number;
  realizado?: number;
  projecao?: number;
  meta: number;
}

interface MetaProjectionChartProps {
  escolaIds?: string[];
  livroIds?: string[];
}

export function MetaProjectionChart({ escolaIds = [], livroIds = [] }: MetaProjectionChartProps) {
  const { metas, loading, getMetaGeral, currentMonth, currentYear } = useMetas({
    escolaIds,
    livroIds,
  });
  const { isAdmin, profile } = useAuth();

  const chartData = useMemo(() => {
    const hoje = new Date();
    const diaAtual = hoje.getDate();
    const ultimoDiaMes = new Date(currentYear, currentMonth, 0).getDate();
    
    // Get the relevant meta data - always use consolidated when filters applied
    let totalMeta: number;
    let totalRealizado: number;

    // When filters are applied or admin, always use consolidated data
    if (isAdmin || escolaIds.length > 0 || livroIds.length > 0) {
      const metaGeral = getMetaGeral();
      totalMeta = metaGeral.totalMeta;
      totalRealizado = metaGeral.totalRealizado;
    } else {
      const escolaMeta = metas.find((m) => m.escola_id === profile?.escola_id);
      if (!escolaMeta) return null;
      totalMeta = escolaMeta.valor;
      totalRealizado = escolaMeta.realizado;
    }

    if (totalMeta === 0) return null;

    // Calculate daily average pace
    const mediaDiaria = diaAtual > 0 ? totalRealizado / diaAtual : 0;

    // Generate chart data
    const data: ChartDataPoint[] = [];

    for (let dia = 1; dia <= ultimoDiaMes; dia++) {
      const point: ChartDataPoint = {
        dia,
        meta: totalMeta,
      };

      if (dia <= diaAtual) {
        // For past/current days, show actual progress (interpolated)
        point.realizado = Math.round((totalRealizado / diaAtual) * dia);
      }

      // Projection line starting from today
      if (dia >= diaAtual) {
        const projecaoValue = totalRealizado + mediaDiaria * (dia - diaAtual);
        point.projecao = Math.round(projecaoValue);
      }

      data.push(point);
    }

    // Calculate projected end value
    const projecaoFinal = totalRealizado + mediaDiaria * (ultimoDiaMes - diaAtual);
    const vaiAtingir = projecaoFinal >= totalMeta;

    return {
      data,
      totalMeta,
      totalRealizado,
      projecaoFinal: Math.round(projecaoFinal),
      vaiAtingir,
      diaAtual,
      ultimoDiaMes,
      mediaDiaria: mediaDiaria.toFixed(1),
    };
  }, [metas, currentMonth, currentYear, isAdmin, profile?.escola_id, getMetaGeral, escolaIds, livroIds]);

  if (loading) {
    return (
      <Card className="col-span-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Projeção de Meta</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] animate-pulse bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  if (!chartData || metas.length === 0) {
    return null;
  }

  const { data, totalMeta, projecaoFinal, vaiAtingir, mediaDiaria } = chartData;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.95 }}
      viewport={{ once: false, amount: 0.2, margin: "-30px" }}
      transition={{ duration: 0.5, delay: 0.1 }}
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
      className="col-span-full"
    >
      <Card className="transition-all duration-300 hover:shadow-lg">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <motion.div
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: false }}
                transition={{ type: "spring", stiffness: 200, delay: 0.3 }}
              >
                {vaiAtingir ? (
                  <TrendingUp className="h-5 w-5 text-foreground" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-muted-foreground" />
                )}
              </motion.div>
              Projeção de Meta - {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </CardTitle>
            <motion.div 
              className={cn(
                'text-sm font-medium px-3 py-1 rounded-full',
                vaiAtingir 
                  ? 'bg-muted text-foreground' 
                  : 'bg-muted text-muted-foreground'
              )}
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: false }}
              transition={{ duration: 0.4, delay: 0.4 }}
            >
              {vaiAtingir ? '✓ Projeção: Meta será atingida' : '○ Projeção: Meta não será atingida'}
            </motion.div>
          </div>
          <motion.p 
            className="text-sm text-muted-foreground mt-1"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: false }}
            transition={{ duration: 0.4, delay: 0.5 }}
          >
            Ritmo atual: <strong>{mediaDiaria}</strong> matrículas/dia → Projeção final: <strong>{projecaoFinal}</strong> de {totalMeta}
          </motion.p>
        </CardHeader>
        <CardContent>
          <motion.div 
            className="h-[300px] w-full"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: false }}
            transition={{ duration: 0.8, delay: 0.4 }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="dia" 
                  tickFormatter={(value) => `${value}`}
                  className="text-xs"
                />
                <YAxis 
                  domain={[0, Math.max(totalMeta * 1.1, projecaoFinal * 1.1)]}
                  className="text-xs"
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'hsl(var(--card))', 
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                  }}
                  labelFormatter={(value) => `Dia ${value}`}
                />
                <Legend />
                
                {/* Meta line (target) */}
                <ReferenceLine 
                  y={totalMeta} 
                  stroke="hsl(var(--primary))" 
                  strokeDasharray="5 5" 
                  label={{ value: 'Meta', position: 'right', fill: 'hsl(var(--primary))' }}
                />
                
                {/* Actual progress */}
                <Line
                  type="monotone"
                  dataKey="realizado"
                  name="Realizado"
                  stroke="hsl(var(--foreground))"
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                />
                
                {/* Projection */}
                <Line
                  type="monotone"
                  dataKey="projecao"
                  name="Projeção"
                  stroke="hsl(var(--muted-foreground))"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </motion.div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
