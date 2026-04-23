import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ModernProgressList } from './ModernProgressList';

interface EscolasChartProps {
  data: { escola_nome: string; count: number }[];
}

export function EscolasChart({ data }: EscolasChartProps) {
  const chartData = [...data].sort((a, b) => b.count - a.count).slice(0, 12);
  const topCount = chartData[0]?.count ?? 0;

  const progressItems = chartData.map((item, index) => ({
    id: `${item.escola_nome}-${index}`,
    label: item.escola_nome,
    value: item.count,
    percentage: topCount > 0 ? (item.count / topCount) * 100 : 0,
    helperText: `Top ${index + 1} no ranking`,
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.95 }}
      viewport={{ once: false, amount: 0.2, margin: '-30px' }}
      transition={{ duration: 0.5, delay: 0.2 }}
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
    >
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Matrículas por Escola</CardTitle>
        </CardHeader>
        <CardContent>
          <ModernProgressList
            items={progressItems}
            tone="violet"
            valueSuffix=""
            emptyMessage="Sem dados de matrículas por escola"
          />
        </CardContent>
      </Card>
    </motion.div>
  );
}
