import { motion } from 'framer-motion';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { ConsultorRankingItem } from '@/hooks/useRankingConsultores';

interface ConsultorRankingTableProps {
  ranking: ConsultorRankingItem[];
  startFrom?: number;
}

function getInitials(name: string) {
  return name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
}

export function ConsultorRankingTable({ ranking, startFrom = 4 }: ConsultorRankingTableProps) {
  const filteredRanking = ranking.filter(item => item.posicao >= startFrom);
  if (filteredRanking.length === 0) return null;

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
            <TableHead>Consultor</TableHead>
            <TableHead className="w-32 text-right">Matrículas</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredRanking.map((item, index) => (
            <motion.tr
              key={item.consultor_id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: 0.9 + index * 0.05 }}
              className="border-b transition-colors hover:bg-muted/50"
            >
              <TableCell className="font-medium">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-muted text-sm">
                  {item.posicao}º
                </span>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={item.avatar_url || undefined} alt={item.consultor_nome} />
                    <AvatarFallback className="text-xs bg-primary/10 text-primary">
                      {getInitials(item.consultor_nome)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="font-medium truncate">{item.consultor_nome}</span>
                    {item.escola_nome && (
                      <Badge variant="secondary" className="text-[10px] leading-tight px-1.5 py-0.5 shrink-0 whitespace-nowrap">
                        {item.escola_nome}
                      </Badge>
                    )}
                  </div>
                </div>
              </TableCell>
              <TableCell className="text-right font-semibold">{item.count}</TableCell>
            </motion.tr>
          ))}
        </TableBody>
      </Table>
    </motion.div>
  );
}
