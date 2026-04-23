import { useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { format, eachDayOfInterval, eachWeekOfInterval, eachMonthOfInterval, differenceInDays, startOfWeek, startOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

interface MatriculaData {
  data_matricula: string;
}

interface PeriodComparisonChartProps {
  currentPeriodData: MatriculaData[];
  previousPeriodData: MatriculaData[];
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  previousPeriodStart: Date;
  previousPeriodEnd: Date;
}

// Helper function to parse date string without timezone issues
const parseDateString = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export function PeriodComparisonChart({
  currentPeriodData,
  previousPeriodData,
  currentPeriodStart,
  currentPeriodEnd,
  previousPeriodStart,
  previousPeriodEnd,
}: PeriodComparisonChartProps) {
  const chartData = useMemo(() => {
    const daysDiff = differenceInDays(currentPeriodEnd, currentPeriodStart);
    
    // Determine granularity based on period length
    let granularity: 'day' | 'week' | 'month' = 'day';
    if (daysDiff > 90) {
      granularity = 'month';
    } else if (daysDiff > 31) {
      granularity = 'week';
    }

    // Generate intervals for current period
    let currentIntervals: Date[];
    let previousIntervals: Date[];

    if (granularity === 'month') {
      currentIntervals = eachMonthOfInterval({ start: currentPeriodStart, end: currentPeriodEnd });
      previousIntervals = eachMonthOfInterval({ start: previousPeriodStart, end: previousPeriodEnd });
    } else if (granularity === 'week') {
      currentIntervals = eachWeekOfInterval({ start: currentPeriodStart, end: currentPeriodEnd }, { weekStartsOn: 0 });
      previousIntervals = eachWeekOfInterval({ start: previousPeriodStart, end: previousPeriodEnd }, { weekStartsOn: 0 });
    } else {
      currentIntervals = eachDayOfInterval({ start: currentPeriodStart, end: currentPeriodEnd });
      previousIntervals = eachDayOfInterval({ start: previousPeriodStart, end: previousPeriodEnd });
    }

    // Count enrollments per interval
    const countByInterval = (data: MatriculaData[], intervals: Date[], granularity: 'day' | 'week' | 'month') => {
      const counts = new Map<string, number>();
      
      intervals.forEach(interval => {
        const key = format(interval, granularity === 'month' ? 'yyyy-MM' : granularity === 'week' ? 'yyyy-ww' : 'yyyy-MM-dd');
        counts.set(key, 0);
      });

      data.forEach(m => {
        const date = parseDateString(m.data_matricula);
        let key: string;
        
        if (granularity === 'month') {
          key = format(startOfMonth(date), 'yyyy-MM');
        } else if (granularity === 'week') {
          key = format(startOfWeek(date, { weekStartsOn: 0 }), 'yyyy-ww');
        } else {
          key = format(date, 'yyyy-MM-dd');
        }
        
        if (counts.has(key)) {
          counts.set(key, (counts.get(key) || 0) + 1);
        }
      });

      return Array.from(counts.values());
    };

    const currentCounts = countByInterval(currentPeriodData, currentIntervals, granularity);
    const previousCounts = countByInterval(previousPeriodData, previousIntervals, granularity);

    // Create labels based on relative position
    const maxLength = Math.max(currentCounts.length, previousCounts.length);
    const data = [];

    for (let i = 0; i < maxLength; i++) {
      let label: string;
      
      if (granularity === 'month') {
        label = currentIntervals[i] 
          ? format(currentIntervals[i], 'MMM', { locale: ptBR })
          : `Mês ${i + 1}`;
      } else if (granularity === 'week') {
        label = `Sem ${i + 1}`;
      } else {
        label = currentIntervals[i] 
          ? format(currentIntervals[i], 'dd/MM', { locale: ptBR })
          : `Dia ${i + 1}`;
      }

      data.push({
        name: label,
        atual: currentCounts[i] || 0,
        anterior: previousCounts[i] || 0,
      });
    }

    return data;
  }, [currentPeriodData, previousPeriodData, currentPeriodStart, currentPeriodEnd, previousPeriodStart, previousPeriodEnd]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-background border rounded-lg shadow-lg p-3">
          <p className="font-medium text-sm mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: <span className="font-semibold">{entry.value}</span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Comparação de Períodos</CardTitle>
          <CardDescription>Evolução das matrículas</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center text-muted-foreground">
            Dados insuficientes para comparação
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Comparação de Períodos</CardTitle>
        <CardDescription>Evolução das matrículas: período atual vs anterior</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="name" 
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
              />
              <YAxis 
                tick={{ fontSize: 12 }}
                className="text-muted-foreground"
                allowDecimals={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend 
                wrapperStyle={{ paddingTop: '10px' }}
                formatter={(value) => (
                  <span className="text-sm text-foreground">
                    {value === 'atual' ? 'Período Atual' : 'Período Anterior'}
                  </span>
                )}
              />
              <Line
                type="monotone"
                dataKey="atual"
                name="atual"
                stroke="hsl(var(--foreground))"
                strokeWidth={2}
                dot={{ fill: 'hsl(var(--foreground))', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="anterior"
                name="anterior"
                stroke="hsl(var(--muted-foreground))"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ fill: 'hsl(var(--muted-foreground))', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
