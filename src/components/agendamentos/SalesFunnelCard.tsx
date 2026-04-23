import { motion } from 'framer-motion';
import { CalendarRange, CheckCircle2, GraduationCap, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { FunnelPeriod } from '@/hooks/useAgendamentos';

interface FunnelStats {
  total: number;
  compareceram: number;
  matriculasFechadas: number;
  retornoVenda: number;
  conversaoComparecimento: number;
  conversaoFinal: number;
}

interface SalesFunnelCardProps {
  stats: FunnelStats;
  period: FunnelPeriod;
  onPeriodChange: (period: FunnelPeriod) => void;
}

const stages = [
  {
    key: 'agendados',
    label: 'Agendados',
    description: 'Base total do período',
    icon: CalendarRange,
    color: 'hsl(var(--funnel-stage-1))',
  },
  {
    key: 'compareceram',
    label: 'Compareceram',
    description: 'Avançaram para atendimento',
    icon: CheckCircle2,
    color: 'hsl(var(--funnel-stage-2))',
  },
  {
    key: 'matriculas',
    label: 'Fecharam matrícula',
    description: 'Conversão final',
    icon: GraduationCap,
    color: 'hsl(var(--funnel-stage-3))',
  },
] as const;

const periodOptions: { value: FunnelPeriod; label: string }[] = [
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
];

export function SalesFunnelCard({ stats, period, onPeriodChange }: SalesFunnelCardProps) {
  const total = Math.max(stats.total, 1);
  const stageValues = [stats.total, stats.compareceram, stats.matriculasFechadas];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <CardTitle className="text-lg font-semibold">Funil comercial</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Leitura rápida do processo entre agendamento, comparecimento e fechamento.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {periodOptions.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={period === option.value ? 'default' : 'outline'}
              onClick={() => onPeriodChange(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:max-w-sm">
          <div className="rounded-2xl border border-border/40 bg-background/40 px-4 py-3">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Comparecimento</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{stats.conversaoComparecimento.toFixed(1)}%</p>
          </div>
          <div className="rounded-2xl border border-border/40 bg-background/40 px-4 py-3">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Conversão final</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{stats.conversaoFinal.toFixed(1)}%</p>
          </div>
        </div>

        {stages.map((stage, index) => {
          const value = stageValues[index];
          const width = Math.max((value / total) * 100, value > 0 ? 8 : 0);
          const Icon = stage.icon;

          return (
            <motion.div
              key={stage.key}
              className="rounded-2xl border border-border/40 bg-background/35 p-4"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.35 }}
              transition={{ duration: 0.35, delay: index * 0.06 }}
            >
              <div className="mb-3 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-2xl border border-border/40"
                    style={{
                      background: `linear-gradient(135deg, ${stage.color}, hsl(var(--card) / 0.92))`,
                      boxShadow: `0 0 24px ${stage.color}33`,
                    }}
                  >
                    <Icon className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-base font-semibold text-foreground">{stage.label}</p>
                    <p className="text-sm text-muted-foreground">{stage.description}</p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-2xl font-semibold text-foreground">{value}</p>
                  <p className="text-xs text-muted-foreground">{((value / total) * 100 || 0).toFixed(1)}% da base</p>
                </div>
              </div>

              <div className="relative h-4 overflow-hidden rounded-full bg-[hsl(var(--progress-track))] shadow-inner">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,hsl(var(--progress-glow)/0.18),transparent_55%)]" />
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full"
                  initial={{ width: 0 }}
                  whileInView={{ width: `${width}%` }}
                  viewport={{ once: false, amount: 0.4 }}
                  transition={{ duration: 0.7, delay: index * 0.08, ease: 'easeOut' }}
                  style={{
                    background: `linear-gradient(90deg, ${stage.color}, hsl(var(--progress-fill-end)))`,
                    boxShadow: `0 0 24px ${stage.color}55`,
                  }}
                >
                  <div className="absolute inset-0 animate-progress-shimmer bg-[linear-gradient(90deg,transparent,hsl(var(--progress-highlight)/0.7),transparent)] opacity-90 mix-blend-screen" />
                </motion.div>
              </div>
            </motion.div>
          );
        })}

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-border/40 bg-background/35 px-4 py-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              Retorno de venda
            </div>
            <p className="text-2xl font-semibold text-foreground">{stats.retornoVenda}</p>
            <p className="text-xs text-muted-foreground">Agendamentos em acompanhamento comercial</p>
          </div>
          <div className="rounded-2xl border border-border/40 bg-background/35 px-4 py-3">
            <p className="mb-2 text-sm font-medium text-foreground">Leitura comercial</p>
            <p className="text-sm text-muted-foreground">
              De cada {stats.total || 0} agendamentos, {stats.compareceram || 0} compareceram e {stats.matriculasFechadas || 0} viraram matrícula.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}