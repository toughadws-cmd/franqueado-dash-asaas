import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import type { Reuniao } from '@/hooks/useReunioesFranqueados';

interface Franqueado {
  user_id: string;
  nome: string;
}

interface SatisfacaoRankingProps {
  reunioes: Reuniao[];
  franqueados: Franqueado[];
}

export function SatisfacaoRanking({ reunioes, franqueados }: SatisfacaoRankingProps) {
  const ranking = useMemo(() => {
    const franqueadoMap = new Map(franqueados.map(f => [f.user_id, f.nome]));
    const scored = new Map<string, { total: number; count: number }>();

    reunioes.forEach(r => {
      if (r.nps_nota !== null && r.nps_respondido_at) {
        const prev = scored.get(r.franqueado_user_id) || { total: 0, count: 0 };
        scored.set(r.franqueado_user_id, { total: prev.total + r.nps_nota, count: prev.count + 1 });
      }
    });

    return Array.from(scored.entries())
      .map(([userId, { total, count }]) => ({
        userId,
        nome: franqueadoMap.get(userId) || 'Franqueado',
        media: total / count,
        count,
      }))
      .sort((a, b) => b.media - a.media);
  }, [reunioes, franqueados]);

  if (ranking.length === 0) return null;

  const emojis = ['😡', '😞', '😐', '🙂', '😊', '🤩'];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.3 }}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Star className="h-5 w-5 text-yellow-500" />
            Ranking de Satisfação
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {ranking.map((item, i) => (
              <div key={item.userId} className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {i + 1}º
                  </span>
                  <span className="font-medium text-foreground">{item.nome}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg">{emojis[Math.round(item.media)]}</span>
                  <span className="text-sm font-bold text-foreground">{item.media.toFixed(1)}</span>
                  <span className="text-xs text-muted-foreground">({item.count} {item.count === 1 ? 'reunião' : 'reuniões'})</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
