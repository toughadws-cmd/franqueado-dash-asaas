import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface VariationIndicatorProps {
  current: number;
  previous: number;
  label?: string;
  showAbsolute?: boolean;
}

export function calculateVariation(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

export function VariationIndicator({ 
  current, 
  previous, 
  label,
  showAbsolute = true 
}: VariationIndicatorProps) {
  const variation = calculateVariation(current, previous);
  const isPositive = variation > 0;
  const isNeutral = variation === 0;

  if (isNeutral) {
    return (
      <div className="flex items-center gap-1 text-xs">
        <Minus className="h-3 w-3 text-muted-foreground" />
        <span className="text-muted-foreground">
          Sem variação {label && `${label}`}
          {showAbsolute && ` (${previous})`}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 text-xs">
      {isPositive ? (
        <TrendingUp className="h-3 w-3 text-green-600" />
      ) : (
        <TrendingDown className="h-3 w-3 text-red-600" />
      )}
      <span className={isPositive ? 'text-green-600' : 'text-red-600'}>
        {isPositive ? '+' : ''}{variation}%
      </span>
      <span className="text-muted-foreground">
        {label || 'vs anterior'}
        {showAbsolute && ` (${previous})`}
      </span>
    </div>
  );
}
