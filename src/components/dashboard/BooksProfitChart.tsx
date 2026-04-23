import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { SalesStats, formatCurrency, formatPercentage } from '@/hooks/useSalesStats';
import { getCollectionColors } from '@/lib/chartTheme';

interface BooksProfitChartProps {
  stats: SalesStats;
}

export function BooksProfitChart({ stats }: BooksProfitChartProps) {
  const data = stats.byLivro.slice(0, 5);
  const totalLucro = stats.lucroTotal;

  if (data.length === 0) {
    return (
      <Card>
        <CardContent>
          <div className="flex h-[300px] items-center justify-center text-muted-foreground">
            Sem dados de lucro por livro
          </div>
        </CardContent>
      </Card>
    );
  }

  const chartData = data.map((item) => {
    const colors = getCollectionColors(item.livroNome);
    return {
      ...item,
      percentual: totalLucro > 0 ? (item.lucro / totalLucro) * 100 : 0,
      colors,
    };
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
    >
      <Card>
        <CardContent>
          <div className="space-y-3">
            {chartData.map((item) => (
              <div
                key={item.livroId}
                className="rounded-2xl border border-border/40 bg-background/35 px-4 py-3"
              >
                <div className="mb-3 flex items-center justify-between gap-3 text-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="h-3.5 w-3.5 shrink-0 rounded-sm"
                      style={{
                        background: `linear-gradient(135deg, ${item.colors.start}, ${item.colors.end})`,
                        boxShadow: `0 0 12px ${item.colors.glow}`,
                      }}
                    />
                    <span className="truncate font-medium text-foreground">{item.livroNome}</span>
                  </div>
                  <div className="flex items-center gap-4 text-muted-foreground">
                    <span>{formatCurrency(item.lucro)}</span>
                    <span className="w-12 text-right">{formatPercentage(item.percentual)}</span>
                  </div>
                </div>

                <div className="relative h-4 overflow-hidden rounded-full bg-[hsl(var(--progress-track))] shadow-inner">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,hsl(var(--progress-glow)/0.18),transparent_55%)] opacity-80" />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${Math.max(item.percentual, 8)}%`,
                      background: `linear-gradient(90deg, ${item.colors.start}, ${item.colors.end})`,
                      boxShadow: `0 0 22px ${item.colors.glow}`,
                    }}
                  >
                    <div className="absolute inset-0 animate-progress-shimmer bg-[linear-gradient(90deg,transparent,hsl(var(--progress-highlight)/0.7),transparent)] opacity-90 mix-blend-screen" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
