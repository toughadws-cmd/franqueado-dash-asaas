import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BookOpen } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { getCollectionColors } from '@/lib/chartTheme';

interface LivroData {
  livro_id: string;
  livro_nome: string;
  count: number;
}

interface LivrosChartProps {
  data: LivroData[];
}

export function LivrosChart({ data }: LivrosChartProps) {
  if (data.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.95 }}
        viewport={{ once: false, amount: 0.2, margin: '-30px' }}
        transition={{ duration: 0.5, delay: 0.15 }}
      >
        <Card className="transition-all duration-300 hover:shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Matrículas por Livro
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex h-[300px] items-center justify-center text-muted-foreground">
              Nenhuma matrícula registrada ainda.
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  const sorted = [...data].sort((a, b) => b.count - a.count);
  const topItems = sorted.slice(0, 6);
  const othersTotal = sorted.slice(6).reduce((sum, item) => sum + item.count, 0);

  const chartData = [
    ...topItems.map((item) => ({
      name: item.livro_nome,
      value: item.count,
      colors: getCollectionColors(item.livro_nome),
    })),
    ...(othersTotal > 0
      ? [
          {
            name: 'Outros',
            value: othersTotal,
            colors: getCollectionColors('default'),
          },
        ]
      : []),
  ];

  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.95 }}
      viewport={{ once: false, amount: 0.2, margin: '-30px' }}
      transition={{ duration: 0.5, delay: 0.15 }}
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
    >
      <Card className="transition-all duration-300 hover:shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <motion.div whileHover={{ rotate: 10 }} transition={{ type: 'spring', stiffness: 300 }}>
              <BookOpen className="h-5 w-5" />
            </motion.div>
            Matrículas por Livro
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr] overflow-hidden min-w-0">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: false }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="h-[280px]"
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                    label={false}
                    animationBegin={0}
                    animationDuration={900}
                  >
                    {chartData.map((item, index) => (
                      <Cell key={`cell-${index}`} fill={item.colors.start} stroke={item.colors.end} strokeWidth={1.5} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number, _name, payload: any) => {
                      const entry = payload?.payload;
                      return [
                        `${value} (${((value / total) * 100).toFixed(1)}%)`,
                        entry?.name ?? 'Matrículas',
                      ];
                    }}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      color: 'hsl(var(--popover-foreground))',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </motion.div>

            <div className="space-y-2">
              {chartData.map((item) => {
                const percentage = ((item.value / total) * 100).toFixed(1);
                return (
                  <div key={item.name} className="flex items-center justify-between rounded-md border border-border/60 p-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{
                          background: `linear-gradient(135deg, ${item.colors.start}, ${item.colors.end})`,
                          boxShadow: `0 0 0.5rem ${item.colors.glow}`,
                        }}
                      />
                      <span className="text-sm text-foreground">{item.name}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{item.value} • {percentage}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
