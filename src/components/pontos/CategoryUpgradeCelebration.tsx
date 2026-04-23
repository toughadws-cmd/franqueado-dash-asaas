import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Crown, Sparkles, Star, X } from 'lucide-react';
import { FranqueadoCategoria, getCategoryLabel, getCategoryColors } from '@/hooks/usePontos';
import { fireCelebrationConfetti } from '@/lib/confetti';

interface CategoryUpgradeCelebrationProps {
  userId: string;
  currentCategory: FranqueadoCategoria;
  totalPontos: number;
  loading: boolean;
}

const CATEGORY_ORDER: FranqueadoCategoria[] = ['bronze', 'silver', 'black', 'infinity'];

const CATEGORY_ICONS: Record<FranqueadoCategoria, string> = {
  bronze: '🥉',
  silver: '🥈',
  black: '🖤',
  infinity: '♾️',
};

const CATEGORY_MESSAGES: Record<FranqueadoCategoria, string> = {
  bronze: 'Continue acumulando pontos!',
  silver: 'Você desbloqueou benefícios exclusivos Silver!',
  black: 'Status Black conquistado — você é top!',
  infinity: 'INFINITY! Você atingiu o nível máximo! 🏆',
};

function getStorageKey(userId: string) {
  const now = new Date();
  const semestre = now.getMonth() < 6 ? 1 : 2;
  return `pontos_category_${userId}_${now.getFullYear()}_${semestre}`;
}

export function CategoryUpgradeCelebration({
  userId,
  currentCategory,
  totalPontos,
  loading,
}: CategoryUpgradeCelebrationProps) {
  const [showCelebration, setShowCelebration] = useState(false);
  const [previousCategory, setPreviousCategory] = useState<FranqueadoCategoria | null>(null);

  useEffect(() => {
    if (loading || !userId || currentCategory === 'bronze') return;

    const key = getStorageKey(userId);
    const stored = localStorage.getItem(key) as FranqueadoCategoria | null;

    const currentIndex = CATEGORY_ORDER.indexOf(currentCategory);
    const storedIndex = stored ? CATEGORY_ORDER.indexOf(stored) : 0;

    if (currentIndex > storedIndex) {
      setPreviousCategory(stored || 'bronze');
      setShowCelebration(true);
      fireCelebrationConfetti();
      // Fire again for extra drama
      setTimeout(() => fireCelebrationConfetti(), 1500);
    }

    localStorage.setItem(key, currentCategory);
  }, [loading, userId, currentCategory]);

  const handleDismiss = () => setShowCelebration(false);

  const colors = getCategoryColors(currentCategory);

  return (
    <AnimatePresence>
      {showCelebration && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleDismiss}
        >
          <motion.div
            className="relative mx-4 max-w-lg w-full overflow-hidden rounded-3xl shadow-2xl"
            initial={{ scale: 0.5, opacity: 0, rotateY: -20 }}
            animate={{ scale: 1, opacity: 1, rotateY: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 40 }}
            transition={{ type: 'spring', damping: 20, stiffness: 200 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Background gradient */}
            <div className={`bg-gradient-to-br ${colors.gradient} p-8 text-center`}>
              {/* Close button */}
              <button
                onClick={handleDismiss}
                className="absolute right-4 top-4 rounded-full bg-white/10 p-1.5 backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <X className={`h-4 w-4 ${colors.accent}`} />
              </button>

              {/* Decorative sparkles */}
              <div className="absolute -left-4 top-8 opacity-20">
                <Sparkles className="h-20 w-20" />
              </div>
              <div className="absolute -right-4 bottom-8 opacity-20">
                <Sparkles className="h-16 w-16" />
              </div>

              {/* Animated crown */}
              <motion.div
                initial={{ y: -40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.3, type: 'spring' }}
                className="mb-4 flex justify-center"
              >
                <div className="relative">
                  <motion.div
                    animate={{ rotate: [0, -8, 8, -4, 4, 0] }}
                    transition={{ duration: 1, delay: 0.6, repeat: 1 }}
                  >
                    <Crown className={`h-16 w-16 ${colors.accent} drop-shadow-lg`} />
                  </motion.div>
                  <motion.div
                    className="absolute -right-2 -top-2"
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 1 }}
                  >
                    <Star className={`h-6 w-6 ${colors.accent}`} />
                  </motion.div>
                </div>
              </motion.div>

              {/* Title */}
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className={`text-xs font-bold uppercase tracking-[0.3em] ${colors.text} opacity-80`}
              >
                Parabéns!
              </motion.p>

              {/* Category upgrade path */}
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5, type: 'spring' }}
                className="my-4 flex items-center justify-center gap-3"
              >
                {previousCategory && (
                  <>
                    <span className={`text-lg font-semibold ${colors.text} opacity-50 line-through`}>
                      {getCategoryLabel(previousCategory)}
                    </span>
                    <motion.span
                      animate={{ x: [0, 6, 0] }}
                      transition={{ duration: 1, repeat: Infinity }}
                      className={colors.accent}
                    >
                      →
                    </motion.span>
                  </>
                )}
                <span className={`text-2xl font-black ${colors.accent}`}>
                  {CATEGORY_ICONS[currentCategory]} {getCategoryLabel(currentCategory)}
                </span>
              </motion.div>

              {/* Animated emoji */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.6, type: 'spring', stiffness: 300 }}
                className="text-6xl my-4"
              >
                {CATEGORY_ICONS[currentCategory]}
              </motion.div>

              {/* Message */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.7 }}
                className={`text-sm font-medium ${colors.text} mt-4`}
              >
                {CATEGORY_MESSAGES[currentCategory]}
              </motion.p>

              {/* Points */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 backdrop-blur-sm"
              >
                <Star className={`h-4 w-4 ${colors.accent}`} />
                <span className={`text-sm font-bold ${colors.accent}`}>
                  {totalPontos.toLocaleString('pt-BR')} pontos no semestre
                </span>
              </motion.div>

              {/* Dismiss hint */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.2 }}
                className={`mt-6 text-xs ${colors.text} opacity-40`}
              >
                Toque para fechar
              </motion.p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
