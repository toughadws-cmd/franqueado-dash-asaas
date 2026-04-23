import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users } from 'lucide-react';
import { ModernProgressList } from './ModernProgressList';

interface ConsultorData {
  user_id: string;
  consultor_nome: string;
  count: number;
}

interface ConsultoresChartProps {
  data: ConsultorData[];
}

export function ConsultoresChart({ data }: ConsultoresChartProps) {
  if (!data || data.length === 0) {
    return null;
  }

  const sortedData = [...data].sort((a, b) => b.count - a.count).slice(0, 10);
  const total = sortedData.reduce((sum, item) => sum + item.count, 0);

  const progressItems = sortedData.map((item) => ({
    id: item.user_id,
    label: item.consultor_nome,
    value: item.count,
    percentage: total > 0 ? (item.count / total) * 100 : 0,
    helperText: `${total > 0 ? ((item.count / total) * 100).toFixed(1) : '0.0'}% do total`,
  }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      viewport={{ once: false, amount: 0.3 }}
      transition={{ duration: 0.5 }}
      whileHover={{ scale: 1.01 }}
    >
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold">
            <Users className="h-5 w-5 text-muted-foreground" />
            Matrículas por Consultor
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ModernProgressList
            items={progressItems}
            tone="violet"
            valueSuffix=""
            emptyMessage="Sem dados de matrículas por consultor"
          />
        </CardContent>
      </Card>
    </motion.div>
  );
}
