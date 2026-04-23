import { TrendingUp, TrendingDown, Minus, ArrowUpDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

interface EscolaStats {
  escola_id: string;
  escola_nome: string;
  count: number;
}

interface SchoolVariationsTableProps {
  currentStats: EscolaStats[];
  previousStats: EscolaStats[];
}

interface VariationRow {
  escola_id: string;
  escola_nome: string;
  currentCount: number;
  previousCount: number;
  variation: number;
  absoluteChange: number;
}

function calculateVariation(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

export function SchoolVariationsTable({ currentStats, previousStats }: SchoolVariationsTableProps) {
  // Create a map of previous stats for easy lookup
  const previousMap = new Map(previousStats.map(s => [s.escola_id, s.count]));
  const currentMap = new Map(currentStats.map(s => [s.escola_id, s]));
  
  // Get all unique school IDs from both periods
  const allSchoolIds = new Set([
    ...currentStats.map(s => s.escola_id),
    ...previousStats.map(s => s.escola_id)
  ]);

  // Calculate variations for all schools
  const variations: VariationRow[] = Array.from(allSchoolIds).map(escolaId => {
    const current = currentMap.get(escolaId);
    const currentCount = current?.count || 0;
    const previousCount = previousMap.get(escolaId) || 0;
    const escolaNome = current?.escola_nome || previousStats.find(s => s.escola_id === escolaId)?.escola_nome || 'Desconhecida';
    
    return {
      escola_id: escolaId,
      escola_nome: escolaNome,
      currentCount,
      previousCount,
      variation: calculateVariation(currentCount, previousCount),
      absoluteChange: currentCount - previousCount,
    };
  });

  // Sort by absolute variation (biggest changes first)
  const sortedVariations = [...variations].sort((a, b) => 
    Math.abs(b.absoluteChange) - Math.abs(a.absoluteChange)
  );

  // Get top gainers and losers (limit to 5 each for cleaner display)
  const topGainers = sortedVariations
    .filter(v => v.absoluteChange > 0)
    .slice(0, 5);
  
  const topLosers = sortedVariations
    .filter(v => v.absoluteChange < 0)
    .slice(0, 5);

  const VariationBadge = ({ variation, absoluteChange }: { variation: number; absoluteChange: number }) => {
    if (absoluteChange === 0) {
      return (
        <div className="flex items-center gap-1 text-muted-foreground">
          <Minus className="h-3 w-3" />
          <span className="text-xs">Sem variação</span>
        </div>
      );
    }
    
    const isPositive = absoluteChange > 0;
    
    return (
      <Badge 
        variant="outline" 
        className={`${isPositive 
          ? 'border-green-500/50 bg-green-500/10 text-green-600' 
          : 'border-red-500/50 bg-red-500/10 text-red-600'
        }`}
      >
        <span className="flex items-center gap-1">
          {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {isPositive ? '+' : ''}{absoluteChange} ({isPositive ? '+' : ''}{variation}%)
        </span>
      </Badge>
    );
  };

  if (sortedVariations.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ArrowUpDown className="h-5 w-5 text-primary" />
          Variações por Escola
        </CardTitle>
        <CardDescription>
          Comparação de desempenho entre período atual e anterior
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Top Gainers */}
          {topGainers.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-3 flex items-center gap-2 text-green-600">
                <TrendingUp className="h-4 w-4" />
                Maiores Crescimentos
              </h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Escola</TableHead>
                    <TableHead className="text-right">Anterior</TableHead>
                    <TableHead className="text-right">Atual</TableHead>
                    <TableHead className="text-right">Variação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topGainers.map((row) => (
                    <TableRow key={row.escola_id}>
                      <TableCell className="font-medium text-sm">{row.escola_nome}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{row.previousCount}</TableCell>
                      <TableCell className="text-right font-medium">{row.currentCount}</TableCell>
                      <TableCell className="text-right">
                        <VariationBadge variation={row.variation} absoluteChange={row.absoluteChange} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Top Losers */}
          {topLosers.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-3 flex items-center gap-2 text-red-600">
                <TrendingDown className="h-4 w-4" />
                Maiores Quedas
              </h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Escola</TableHead>
                    <TableHead className="text-right">Anterior</TableHead>
                    <TableHead className="text-right">Atual</TableHead>
                    <TableHead className="text-right">Variação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topLosers.map((row) => (
                    <TableRow key={row.escola_id}>
                      <TableCell className="font-medium text-sm">{row.escola_nome}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{row.previousCount}</TableCell>
                      <TableCell className="text-right font-medium">{row.currentCount}</TableCell>
                      <TableCell className="text-right">
                        <VariationBadge variation={row.variation} absoluteChange={row.absoluteChange} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {topGainers.length === 0 && topLosers.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            Não há variações significativas entre os períodos
          </div>
        )}
      </CardContent>
    </Card>
  );
}
