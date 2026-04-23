import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { ConsultorRankingItem } from '@/hooks/useRankingConsultores';

interface ConsultorRankingPodiumProps {
  ranking: ConsultorRankingItem[];
}

const podiumConfig = [
  {
    position: 2,
    label: '2º',
    delay: 0.2,
    gradient: 'from-slate-200 via-slate-300 to-slate-400',
    ring: 'ring-slate-300/60',
    avatarRing: 'ring-4 ring-slate-300',
    badge: 'bg-gradient-to-br from-slate-300 to-slate-500 text-white',
    glow: 'shadow-slate-400/20',
    scale: 'sm:w-44',
    avatarSize: 'h-16 w-16',
  },
  {
    position: 1,
    label: '1º',
    delay: 0,
    gradient: 'from-yellow-300 via-yellow-400 to-amber-500',
    ring: 'ring-yellow-400/50',
    avatarRing: 'ring-4 ring-yellow-400',
    badge: 'bg-gradient-to-br from-yellow-400 to-amber-600 text-white',
    glow: 'shadow-yellow-400/30',
    scale: 'sm:w-52',
    avatarSize: 'h-20 w-20',
  },
  {
    position: 3,
    label: '3º',
    delay: 0.3,
    gradient: 'from-amber-500 via-amber-600 to-amber-700',
    ring: 'ring-amber-500/40',
    avatarRing: 'ring-4 ring-amber-500',
    badge: 'bg-gradient-to-br from-amber-500 to-amber-700 text-white',
    glow: 'shadow-amber-500/20',
    scale: 'sm:w-44',
    avatarSize: 'h-16 w-16',
  },
];

function getInitials(name: string) {
  return name
    .split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function ConsultorRankingPodium({ ranking }: ConsultorRankingPodiumProps) {
  const top3 = ranking.slice(0, 3);
  if (top3.length === 0) return null;

  const displayOrder = [
    top3.find(r => r.posicao === 2),
    top3.find(r => r.posicao === 1),
    top3.find(r => r.posicao === 3),
  ].filter(Boolean) as ConsultorRankingItem[];

  return (
    <div className="flex items-end justify-center gap-3 sm:gap-5 py-8">
      {displayOrder.map((item, index) => {
        const config = podiumConfig[index];
        if (!config) return null;
        const isFirst = config.position === 1;

        return (
          <motion.div
            key={item.consultor_id}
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
            {/* Avatar with metallic ring */}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: config.delay + 0.4, type: 'spring', stiffness: 200 }}
              className="relative mb-2"
            >
              <Avatar className={`${config.avatarSize} ${config.avatarRing} shadow-lg`}>
                <AvatarImage src={item.avatar_url || undefined} alt={item.consultor_nome} />
                <AvatarFallback className={`bg-gradient-to-br ${config.gradient} text-white font-bold ${isFirst ? 'text-lg' : 'text-sm'}`}>
                  {getInitials(item.consultor_nome)}
                </AvatarFallback>
              </Avatar>
              {/* Position badge on avatar */}
              <div className={`absolute -bottom-1 -right-1 ${config.badge} w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shadow-md`}>
                {config.label}
              </div>
            </motion.div>

            {/* Card */}
            <Card
              className={`w-28 ${config.scale} overflow-hidden ring-2 ${config.ring} backdrop-blur-xl bg-card/80 border-0 shadow-xl ${config.glow} ${isFirst ? 'shadow-2xl' : ''}`}
            >
              <CardContent className="p-4 sm:p-5 text-center">
                <div className={`h-1 w-full rounded-full bg-gradient-to-r ${config.gradient} mb-3 mx-auto`} />

                <h3
                  className={`font-bold truncate mb-1 ${isFirst ? 'text-base' : 'text-sm'}`}
                  title={item.consultor_nome}
                >
                  {item.consultor_nome}
                </h3>

                {item.escola_nome && (
                  <Badge variant="secondary" className="text-[10px] leading-tight px-1.5 py-0.5 max-w-full truncate inline-block mb-1">
                    {item.escola_nome}
                  </Badge>
                )}
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: config.delay + 0.7 }}
                  className={`font-extrabold text-primary ${isFirst ? 'text-3xl' : 'text-2xl'}`}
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
