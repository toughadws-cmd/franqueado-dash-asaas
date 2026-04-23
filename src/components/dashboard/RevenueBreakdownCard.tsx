import { motion } from 'framer-motion';
import { Receipt, CreditCard, CalendarCheck, Wallet, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { SalesStats, formatCurrency, formatPercentage } from '@/hooks/useSalesStats';

interface RevenueBreakdownCardProps {
  stats: SalesStats;
  showProfitInfo?: boolean;
}

export function RevenueBreakdownCard({ stats, showProfitInfo = true }: RevenueBreakdownCardProps) {
  const { 
    faturamentoLiquido, 
    taxaMatriculaTotal, 
    mensalidadeTotal, 
    faturamentoCompleto,
    matriculasComTaxa,
    matriculasComMensalidade,
    lucroTotal,
    margemLucro,
  } = stats;
  
  const hasAnyData = faturamentoCompleto > 0;
  
  if (!hasAnyData) {
    return null;
  }
  
  // Calcula percentuais
  const pctLivros = faturamentoCompleto > 0 ? (faturamentoLiquido / faturamentoCompleto) * 100 : 0;
  const pctTaxa = faturamentoCompleto > 0 ? (taxaMatriculaTotal / faturamentoCompleto) * 100 : 0;
  const pctMensalidade = faturamentoCompleto > 0 ? (mensalidadeTotal / faturamentoCompleto) * 100 : 0;
  
  const breakdownItems = [
    {
      label: 'Livros',
      value: faturamentoLiquido,
      percentage: pctLivros,
      icon: <Receipt className="h-4 w-4" />,
      description: 'Venda de materiais',
      color: 'bg-primary',
    },
    {
      label: 'Taxas de Matrícula',
      value: taxaMatriculaTotal,
      percentage: pctTaxa,
      icon: <CreditCard className="h-4 w-4" />,
      description: `${matriculasComTaxa} matrículas`,
      color: 'bg-secondary',
    },
    {
      label: 'Mensalidades',
      value: mensalidadeTotal,
      percentage: pctMensalidade,
      icon: <CalendarCheck className="h-4 w-4" />,
      description: `${matriculasComMensalidade} matrículas`,
      color: 'bg-muted-foreground',
    },
  ].filter((item) => item.value > 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
    >
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg font-semibold">
            <Wallet className="h-5 w-5" />
            Detalhamento do Faturamento
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Total Summary */}
          <div className="flex items-baseline justify-between border-b pb-3">
            <div>
              <p className="text-sm text-muted-foreground">Faturamento Total</p>
              <p className="text-2xl font-bold">{formatCurrency(faturamentoCompleto)}</p>
            </div>
            {showProfitInfo && (
              <div className="text-right">
                <div className="flex items-center gap-1 text-sm">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="font-medium">{formatCurrency(lucroTotal)}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Margem: {formatPercentage(margemLucro)}
                </p>
              </div>
            )}
          </div>
          
          {/* Breakdown Items */}
          <div className="space-y-4">
            {breakdownItems.map((item) => (
              <div key={item.label} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{item.icon}</span>
                    <span className="font-medium">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">{formatCurrency(item.value)}</span>
                    <span className="w-12 text-right text-muted-foreground">
                      {formatPercentage(item.percentage)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Progress value={item.percentage} className="h-2 flex-1" />
                  <span className="text-xs text-muted-foreground w-24 text-right">
                    {item.description}
                  </span>
                </div>
              </div>
            ))}
          </div>
          
          {/* Summary Footer */}
          {mensalidadeTotal > 0 && (
            <div className="border-t pt-3 mt-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Receita Recorrente (Mensalidades):</span>
                <span className="font-medium">
                  {formatCurrency(mensalidadeTotal)}
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}
