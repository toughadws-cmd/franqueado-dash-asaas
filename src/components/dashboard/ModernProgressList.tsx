import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface ModernProgressItem {
  id: string;
  label: string;
  value: number;
  percentage: number;
  helperText?: string;
}

interface ModernProgressListProps {
  items: ModernProgressItem[];
  tone?: 'violet';
  valueSuffix?: string;
  emptyMessage?: string;
}

export function ModernProgressList({
  items,
  tone = 'violet',
  valueSuffix = '',
  emptyMessage = 'Sem dados para exibir',
}: ModernProgressListProps) {
  if (!items.length) {
    return (
      <div className="flex h-[280px] items-center justify-center rounded-2xl border border-border/50 bg-muted/20 text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item, index) => (
        <motion.div
          key={item.id}
          className="group rounded-2xl border border-border/40 bg-background/30 px-4 py-3 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:bg-background/50"
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.35 }}
          transition={{ duration: 0.35, delay: index * 0.04 }}
        >
          <div className="mb-2 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{item.label}</p>
              {item.helperText ? (
                <p className="text-xs text-muted-foreground">{item.helperText}</p>
              ) : null}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-semibold text-foreground">
                {item.value}
                {valueSuffix}
              </p>
              <p className="text-xs text-muted-foreground">{item.percentage.toFixed(1)}%</p>
            </div>
          </div>

          <div className="relative h-3 overflow-hidden rounded-full bg-[hsl(var(--progress-track))] shadow-inner">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_left,hsl(var(--progress-glow)/0.22),transparent_55%)] opacity-80" />
            <motion.div
              className={cn(
                'modern-progress-fill absolute inset-y-0 left-0 rounded-full',
                tone === 'violet' && 'modern-progress-fill-violet'
              )}
              initial={{ width: 0 }}
              whileInView={{ width: `${Math.max(item.percentage, 4)}%` }}
              viewport={{ once: false, amount: 0.4 }}
              transition={{ duration: 0.7, delay: index * 0.05, ease: 'easeOut' }}
            >
              <div className="absolute inset-0 opacity-90 mix-blend-screen bg-[linear-gradient(90deg,transparent,hsl(var(--progress-highlight)/0.75),transparent)] animate-progress-shimmer" />
            </motion.div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
