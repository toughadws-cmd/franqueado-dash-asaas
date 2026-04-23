import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BookOpen } from 'lucide-react';
import { AnimatedChartDefs } from './AnimatedChartDefs';
import { createAnimatedGradientId, getCollectionColors } from '@/lib/chartTheme';

interface LivroData {
  livro_id: string;
  livro_nome: string;
  count: number;
}

interface LivrosReportChartProps {
  data: LivroData[];
}

export function LivrosReportChart({ data }: LivrosReportChartProps) {
  const chartData = [...data]
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map((item) => ({
      name: item.livro_nome.length > 20 ? `${item.livro_nome.substring(0, 17)}...` : item.livro_nome,
      fullName: item.livro_nome,
      matriculas: item.count,
      colors: getCollectionColors(item.livro_nome),
    }));

  const gradients = chartData.map((item, index) => ({
    id: createAnimatedGradientId('livros-report-gradient', item.fullName, index),
    ...item.colors,
  }));

  return (
    <Card className="animate-fade-in">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          Matrículas por Livro
        </CardTitle>
        <CardDescription>Distribuição de matrículas por material didático</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left: 20, right: 20 }}>
              <AnimatedChartDefs gradients={gradients} />
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis type="number" className="text-xs" />
              <YAxis dataKey="name" type="category" width={120} className="text-xs" tick={{ fontSize: 11 }} />
              <Tooltip
                cursor={{ fill: 'hsl(var(--accent) / 0.22)' }}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
                formatter={(value: number, _name: string, props: any) => [`${value} matrículas`, props.payload.fullName]}
              />
              <Bar dataKey="matriculas" radius={[0, 6, 6, 0]}>
                {chartData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={`url(#${createAnimatedGradientId('livros-report-gradient', entry.fullName, index)})`}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
