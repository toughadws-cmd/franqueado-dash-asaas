import { motion } from 'framer-motion';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { RankingItem } from '@/hooks/useRankingPublico';

interface RankingTableProps {
  ranking: RankingItem[];
  startFrom?: number;
}

export function RankingTable({ ranking, startFrom = 4 }: RankingTableProps) {
  const filteredRanking = ranking.filter(item => item.posicao >= startFrom);
  
  if (filteredRanking.length === 0) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.8 }}
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-20">Posição</TableHead>
            <TableHead>Escola</TableHead>
            <TableHead className="w-32 text-right">Matrículas</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredRanking.map((item, index) => (
            <motion.tr
              key={item.escola_id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ 
                duration: 0.3, 
                delay: 0.9 + index * 0.05,
                ease: [0.25, 0.46, 0.45, 0.94]
              }}
              className="border-b transition-colors hover:bg-muted/50"
            >
              <TableCell className="font-medium">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-muted text-sm">
                  {item.posicao}º
                </span>
              </TableCell>
              <TableCell className="font-medium">{item.escola_nome}</TableCell>
              <TableCell className="text-right font-semibold">{item.count}</TableCell>
            </motion.tr>
          ))}
        </TableBody>
      </Table>
    </motion.div>
  );
}
