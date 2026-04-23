import { TrendingUp, TrendingDown, Minus, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import type { TrendDirection } from '@/hooks/useRankingPublico';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface TrendIndicatorProps {
  trend: TrendDirection;
  variacao: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export function TrendIndicator({ trend, variacao, size = 'md', showLabel = false }: TrendIndicatorProps) {
  const sizeClasses = {
    sm: 'h-3 w-3',
    md: 'h-4 w-4',
    lg: 'h-5 w-5',
  };

  const containerClasses = {
    sm: 'text-xs gap-0.5',
    md: 'text-sm gap-1',
    lg: 'text-base gap-1',
  };

  const iconClass = sizeClasses[size];

  const getContent = () => {
    switch (trend) {
      case 'up':
        return {
          icon: <TrendingUp className={`${iconClass} text-green-500`} />,
          label: `+${variacao}`,
          tooltip: `Subiu ${variacao} posição${variacao > 1 ? 'ões' : ''}`,
          color: 'text-green-500',
          bgColor: 'bg-green-500/10',
        };
      case 'down':
        return {
          icon: <TrendingDown className={`${iconClass} text-red-500`} />,
          label: `-${variacao}`,
          tooltip: `Desceu ${variacao} posição${variacao > 1 ? 'ões' : ''}`,
          color: 'text-red-500',
          bgColor: 'bg-red-500/10',
        };
      case 'new':
        return {
          icon: <Sparkles className={`${iconClass} text-blue-500`} />,
          label: 'Novo',
          tooltip: 'Novo no ranking',
          color: 'text-blue-500',
          bgColor: 'bg-blue-500/10',
        };
      case 'same':
      default:
        return {
          icon: <Minus className={`${iconClass} text-muted-foreground`} />,
          label: '=',
          tooltip: 'Mesma posição',
          color: 'text-muted-foreground',
          bgColor: 'bg-muted/50',
        };
    }
  };

  const content = getContent();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className={`inline-flex items-center ${containerClasses[size]} ${content.bgColor} px-1.5 py-0.5 rounded-full`}
          >
            {content.icon}
            {showLabel && trend !== 'same' && (
              <span className={`font-medium ${content.color}`}>
                {content.label}
              </span>
            )}
          </motion.div>
        </TooltipTrigger>
        <TooltipContent>
          <p>{content.tooltip}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
