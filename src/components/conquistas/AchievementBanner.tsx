import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, X } from 'lucide-react';
import { fireCelebrationConfetti } from '@/lib/confetti';

interface AchievementBannerProps {
  isVisible: boolean;
  onClose: () => void;
  escolaNome: string;
}

export function AchievementBanner({ isVisible, onClose, escolaNome }: AchievementBannerProps) {
  useEffect(() => {
    if (isVisible) {
      fireCelebrationConfetti();
      const timer = setTimeout(onClose, 4000);
      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="relative mx-4 max-w-md overflow-hidden rounded-2xl border border-yellow-500/30 bg-card p-8 text-center shadow-2xl"
            initial={{ scale: 0.3, opacity: 0, rotateX: 45 }}
            animate={{ scale: 1, opacity: 1, rotateX: 0 }}
            exit={{ scale: 0.5, opacity: 0, y: 50 }}
            transition={{ type: 'spring', stiffness: 200, damping: 15 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button onClick={onClose} className="absolute right-3 top-3 text-muted-foreground hover:text-foreground">
              <X className="h-5 w-5" />
            </button>

            {/* Glow effect */}
            <div className="absolute inset-0 bg-gradient-to-b from-yellow-500/10 via-transparent to-transparent" />

            {/* Trophy icon */}
            <motion.div
              className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-yellow-400 to-amber-600 shadow-lg shadow-yellow-500/30"
              initial={{ y: -30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2, type: 'spring' }}
            >
              <Trophy className="h-10 w-10 text-white" />
            </motion.div>

            {/* Achievement unlocked text */}
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.3em] text-yellow-500">
                Conquista Desbloqueada!
              </p>
              <h2 className="mb-2 text-2xl font-black text-foreground">
                🎉 10ª Matrícula!
              </h2>
              <p className="text-sm text-muted-foreground">
                A unidade <span className="font-semibold text-foreground">{escolaNome}</span> alcançou 10 matrículas este mês!
              </p>
              <p className="mt-3 animate-pulse text-sm font-medium text-yellow-500">
                Você ganhou um prêmio! Raspe para descobrir →
              </p>
            </motion.div>

            {/* Animated border */}
            <div className="absolute inset-0 rounded-2xl border-2 border-yellow-500/20" />
            <motion.div
              className="absolute inset-0 rounded-2xl border-2 border-yellow-500/40"
              animate={{ opacity: [0.2, 0.6, 0.2] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
