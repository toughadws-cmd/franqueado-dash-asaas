import { motion } from 'framer-motion';
import { Tag, Percent, DollarSign, Pencil } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { SalesStats, formatCurrency, formatPercentage } from '@/hooks/useSalesStats';

interface DiscountsSummaryCardProps {
  stats: SalesStats;
}

export function DiscountsSummaryCard({ stats }: DiscountsSummaryCardProps) {
  const { descontosTotal, descontosMedio, descontosPorTipo, faturamentoBruto } = stats;
  
  const totalDescontos = 
    descontosPorTipo.percentual + 
    descontosPorTipo.valorFixo + 
    descontosPorTipo.personalizado;
  
  const discountTypes = [
    {
      label: 'Percentual',
      value: descontosPorTipo.percentual,
      icon: <Percent className="h-4 w-4" />,
      percentage: totalDescontos > 0 ? (descontosPorTipo.percentual / totalDescontos) * 100 : 0,
    },
    {
      label: 'Valor Fixo',
      value: descontosPorTipo.valorFixo,
      icon: <DollarSign className="h-4 w-4" />,
      percentage: totalDescontos > 0 ? (descontosPorTipo.valorFixo / totalDescontos) * 100 : 0,
    },
    {
      label: 'Preço Customizado',
      value: descontosPorTipo.personalizado,
      icon: <Pencil className="h-4 w-4" />,
      percentage: totalDescontos > 0 ? (descontosPorTipo.personalizado / totalDescontos) * 100 : 0,
    },
  ].filter((d) => d.value > 0);

  if (descontosTotal === 0) {
    return null; // Don't show card if no discounts
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
    >
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold">
            <Tag className="h-5 w-5" />
            Descontos Concedidos
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Total Summary */}
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-2xl font-bold">{formatCurrency(descontosTotal)}</p>
              <p className="text-sm text-muted-foreground">
                {formatPercentage(descontosMedio)} do faturamento bruto
              </p>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <p>Bruto: {formatCurrency(faturamentoBruto)}</p>
            </div>
          </div>
          
          {/* Discount Types Breakdown */}
          {discountTypes.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-muted-foreground">Por Tipo:</p>
              {discountTypes.map((type) => (
                <div key={type.label} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">{type.icon}</span>
                      <span>{type.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{formatCurrency(type.value)}</span>
                      <span className="w-12 text-right text-muted-foreground">
                        {formatPercentage(type.percentage)}
                      </span>
                    </div>
                  </div>
                  <Progress value={type.percentage} className="h-1.5" />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
