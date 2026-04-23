import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import type { RankingItem } from '@/hooks/useRankingPublico';

interface RankingPodiumProps {
  ranking: RankingItem[];
}

const podiumConfig = [
  {
    position: 2,
    label: '2º',
    delay: 0.2,
    gradient: 'from-slate-200 via-slate-300 to-slate-400',
    ring: 'ring-slate-300/50',
    badge: 'bg-gradient-to-br from-slate-300 to-slate-500 text-white',
    glow: 'shadow-slate-400/20',
    scale: 'sm:w-44',
  },
  {
    position: 1,
    label: '1º',
    delay: 0,
    gradient: 'from-yellow-300 via-yellow-400 to-amber-500',
    ring: 'ring-yellow-400/50',
    badge: 'bg-gradient-to-br from-yellow-400 to-amber-600 text-white',
    glow: 'shadow-yellow-400/30',
    scale: 'sm:w-52',
  },
  {
    position: 3,
    label: '3º',
    delay: 0.3,
    gradient: 'from-amber-500 via-amber-600 to-amber-700',
    ring: 'ring-amber-500/40',
    badge: 'bg-gradient-to-br from-amber-500 to-amber-700 text-white',
    glow: 'shadow-amber-500/20',
    scale: 'sm:w-44',
  },
];

export function RankingPodium({ ranking }: RankingPodiumProps) {
  if (ranking.length < 3) return null;

  const displayOrder = [ranking[1], ranking[0], ranking[2]];

  return (
    <div className="flex items-end justify-center gap-3 sm:gap-5 py-8">
      {displayOrder.map((item, index) => {
        const config = podiumConfig[index];
        const isFirst = config.position === 1;

        return (
          <motion.div
            key={item.escola_id}
            initial={{ opacity: 0, y: 60, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{
              duration: 0.7,
              delay: config.delay + 0.2,
              type: 'spring',
              stiffness: 100,
            }}
            className={`flex flex-col items-center ${isFirst ? 'z-10' : 'z-0'}`}
          >
            {/* Position Badge */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: config.delay + 0.5, type: 'spring', stiffness: 250 }}
              className={`${config.badge} w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold mb-3 shadow-lg`}
            >
              {config.label}
            </motion.div>

            {/* Card */}
            <Card
              className={`w-28 ${config.scale} overflow-hidden ring-2 ${config.ring} backdrop-blur-xl bg-card/80 border-0 shadow-xl ${config.glow} ${isFirst ? 'shadow-2xl' : ''}`}
            >
              <CardContent className="p-4 sm:p-5 text-center">
                {/* Metallic accent bar */}
                <div className={`h-1 w-full rounded-full bg-gradient-to-r ${config.gradient} mb-4 mx-auto`} />

                <h3
                  className={`font-bold truncate mb-2 ${isFirst ? 'text-base sm:text-lg' : 'text-sm'}`}
                  title={item.escola_nome}
                >
                  {item.escola_nome}
                </h3>

                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: config.delay + 0.7 }}
                  className={`font-extrabold text-primary ${isFirst ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}
                >
                  {item.count}
                </motion.p>
                <p className="text-xs text-muted-foreground mt-1">matrículas</p>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
}
