import { motion } from 'framer-motion';
import { DollarSign, TrendingUp, Wallet, Percent, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { SalesStats, formatCurrency, formatPercentage } from '@/hooks/useSalesStats';
import { cn } from '@/lib/utils';

interface SalesStatsCardsProps {
  stats: SalesStats;
}

export function SalesStatsCards({ stats }: SalesStatsCardsProps) {
  const cards = [
    {
      title: 'Faturamento Livros',
      value: formatCurrency(stats.faturamentoLiquido),
      icon: <DollarSign className="h-5 w-5" />,
      description: 'Venda de materiais',
      tooltip: 'Soma dos valores de venda dos livros (após descontos)',
    },
    {
      title: 'Custo Total',
      value: formatCurrency(stats.custoTotal),
      icon: <Wallet className="h-5 w-5" />,
      description: 'Base de custo',
      tooltip: 'Soma dos preços de custo dos livros vendidos',
    },
    {
      title: 'Lucro',
      value: formatCurrency(stats.lucroTotal),
      icon: <TrendingUp className="h-5 w-5" />,
      description: 'Resultado',
      tooltip: 'Lucro da venda de livros (Faturamento Livros - Custo Total)',
      highlight: true,
      isPositive: stats.lucroTotal >= 0,
    },
    {
      title: 'Margem',
      value: formatPercentage(stats.margemLucro),
      icon: <Percent className="h-5 w-5" />,
      description: 'De lucro',
      tooltip: 'Percentual de lucro sobre o faturamento',
    },
  ];

  return (
    <TooltipProvider>
      <div className="space-y-2">
        {stats.incompleteData && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <AlertCircle className="h-4 w-4" />
            <span>Alguns valores são estimados (matrículas sem preço registrado)</span>
          </motion.div>
        )}
        
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card, index) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <Card
                    className={cn(
                      'relative overflow-hidden transition-all hover:shadow-md',
                      card.highlight && 'ring-2 ring-primary/20'
                    )}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-muted-foreground">
                            {card.title}
                          </p>
                          <p
                            className={cn(
                              'text-2xl font-bold tracking-tight',
                              card.highlight && (card.isPositive ? 'text-foreground' : 'text-destructive')
                            )}
                          >
                            {card.value}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {card.description}
                          </p>
                        </div>
                        <div
                          className={cn(
                            'rounded-lg p-2',
                            card.highlight
                              ? card.isPositive
                                ? 'bg-primary/10 text-primary'
                                : 'bg-destructive/10 text-destructive'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {card.icon}
                        </div>
                      </div>
                      
                      {card.highlight && (
                        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 to-primary" />
                      )}
                    </CardContent>
                  </Card>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{card.tooltip}</p>
                </TooltipContent>
              </Tooltip>
            </motion.div>
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}
