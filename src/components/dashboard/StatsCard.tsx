import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatsCardProps {
  title: string;
  value: number | string;
  icon: ReactNode;
  description?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  gradient?: 'primary' | 'accent' | 'info' | 'success';
  index?: number;
}

export function StatsCard({
  title,
  value,
  icon,
  description,
  trend,
  index = 0,
}: StatsCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, scale: 0.95 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 30, scale: 0.95 }}
      viewport={{ once: false, amount: 0.3, margin: "-20px" }}
      transition={{ 
        duration: 0.5, 
        delay: index * 0.1,
        ease: [0.25, 0.46, 0.45, 0.94]
      }}
      whileHover={{ 
        y: -4,
        transition: { duration: 0.2 }
      }}
    >
      <Card className="transition-all duration-300 hover:shadow-xl dark:hover:border-primary/20 hover:border-primary/15">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">{title}</p>
              <div className="flex items-baseline gap-2">
                <motion.p 
                  className="text-2xl sm:text-3xl font-semibold tracking-tight"
                  initial={{ opacity: 0, scale: 0.5 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: false }}
                  transition={{ duration: 0.5, delay: index * 0.1 + 0.2 }}
                >
                  {value}
                </motion.p>
                {trend && (
                  <motion.span
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: false }}
                    transition={{ duration: 0.3, delay: index * 0.1 + 0.4 }}
                    className={cn(
                      'text-sm font-medium',
                      trend.isPositive ? 'text-emerald-500' : 'text-rose-500'
                    )}
                  >
                    {trend.isPositive ? '↑' : '↓'}{Math.abs(trend.value)}%
                  </motion.span>
                )}
              </div>
              {description && (
                <p className="text-xs text-muted-foreground">{description}</p>
              )}
            </div>
            <motion.div 
              className="rounded-xl bg-primary/10 p-2.5 text-primary dark:bg-primary/15"
              whileHover={{ scale: 1.1, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
            >
              {icon}
            </motion.div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
