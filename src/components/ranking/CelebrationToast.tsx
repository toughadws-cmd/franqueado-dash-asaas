import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import celebrationGif from '@/assets/celebration.gif';

interface CelebrationToastProps {
  escolas: string[];
  isVisible: boolean;
  onClose: () => void;
  duration?: number; // Duration in ms (defaults to 5000)
  imageUrl?: string | null; // Custom image URL
  message?: string | null; // Custom message
}

const fireConfetti = () => {
  // Fire confetti from both sides
  const count = 200;
  const defaults = {
    origin: { y: 0.7 },
    zIndex: 300,
  };

  function fire(particleRatio: number, opts: confetti.Options) {
    confetti({
      ...defaults,
      ...opts,
      particleCount: Math.floor(count * particleRatio),
      colors: ['#ffffff', '#888888', '#444444', '#666666', '#aaaaaa'],
    });
  }

  // Multiple bursts for a dramatic effect
  fire(0.25, { spread: 26, startVelocity: 55, origin: { x: 0.2, y: 0.7 } });
  fire(0.2, { spread: 60, origin: { x: 0.5, y: 0.7 } });
  fire(0.25, { spread: 26, startVelocity: 55, origin: { x: 0.8, y: 0.7 } });
  fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8, origin: { x: 0.5, y: 0.7 } });
  fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2, origin: { x: 0.5, y: 0.7 } });
  fire(0.1, { spread: 120, startVelocity: 45, origin: { x: 0.5, y: 0.7 } });
};

export function CelebrationToast({ escolas, isVisible, onClose, duration = 5000, imageUrl, message }: CelebrationToastProps) {
  // Ensure minimum duration of 3s and max of 30s
  const displayDuration = Math.max(3000, Math.min(30000, duration));
  
  // Use custom image or default celebration gif
  const displayImage = imageUrl || celebrationGif;
  
  useEffect(() => {
    if (isVisible) {
      // Fire confetti when toast becomes visible
      fireConfetti();
      
      const timer = setTimeout(() => {
        onClose();
      }, displayDuration);
      return () => clearTimeout(timer);
    }
  }, [isVisible, onClose, displayDuration]);

  const count = escolas.length;
  const uniqueEscolas = [...new Set(escolas)];
  const isSingle = count === 1;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: -20 }}
          transition={{ 
            type: 'spring', 
            stiffness: 300, 
            damping: 20 
          }}
          className="fixed inset-0 z-[200] flex items-center justify-center pointer-events-none"
        >
          <motion.div 
            className="relative pointer-events-auto bg-background border-2 border-foreground/20 rounded-3xl p-12 shadow-2xl max-w-2xl mx-4"
            initial={{ boxShadow: '0 0 0 0 hsl(var(--foreground) / 0)' }}
            animate={{ 
              boxShadow: [
                '0 0 0 0 hsl(var(--foreground) / 0)',
                '0 0 60px 10px hsl(var(--foreground) / 0.1)',
                '0 0 30px 5px hsl(var(--foreground) / 0.05)',
              ]
            }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            {/* Close button */}
            <button 
              onClick={onClose}
              className="absolute top-4 right-4 p-2 rounded-full hover:bg-muted transition-colors"
            >
              <X className="h-6 w-6 text-muted-foreground" />
            </button>

            {/* Decorative elements */}
            <motion.div
              className="absolute -top-4 -left-4"
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Sparkles className="h-8 w-8 text-foreground/40" />
            </motion.div>
            <motion.div
              className="absolute -top-4 -right-4"
              animate={{ rotate: [0, -10, 10, 0] }}
              transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
            >
              <Sparkles className="h-8 w-8 text-foreground/40" />
            </motion.div>
            <motion.div
              className="absolute -bottom-4 left-1/2 -translate-x-1/2"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <Sparkles className="h-7 w-7 text-foreground/30" />
            </motion.div>

            {/* Content */}
            <div className="text-center">
              {/* Celebration Image */}
              <motion.div
                className="inline-flex items-center justify-center w-40 h-40 rounded-full overflow-hidden mb-6"
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                <img 
                  src={displayImage} 
                  alt="Celebration"
                  className="w-full h-full object-cover"
                />
              </motion.div>

              {/* Title */}
              <motion.h2 
                className="text-4xl font-bold text-foreground mb-4"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                🎉 Parabéns!
              </motion.h2>

              {/* Message */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                {message ? (
                  <>
                    <p className="text-xl text-muted-foreground mb-2">
                      {message}
                    </p>
                    {uniqueEscolas.length > 0 && uniqueEscolas[0] !== '🎊 Celebração Manual' && (
                      <div className="flex flex-wrap justify-center gap-3 mt-4">
                        {uniqueEscolas.map((escola, index) => (
                          <motion.span
                            key={escola}
                            className="text-base font-medium text-foreground px-4 py-2 bg-foreground/5 rounded-full"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.4 + index * 0.1 }}
                          >
                            {escola}
                          </motion.span>
                        ))}
                      </div>
                    )}
                  </>
                ) : isSingle ? (
                  <>
                    <p className="text-xl text-muted-foreground mb-2">
                      Nova matrícula fechada!
                    </p>
                    <motion.p 
                      className="text-2xl font-semibold text-foreground px-6 py-3 bg-foreground/5 rounded-xl inline-block"
                      animate={{ 
                        backgroundColor: [
                          'hsl(var(--foreground) / 0.05)',
                          'hsl(var(--foreground) / 0.1)',
                          'hsl(var(--foreground) / 0.05)',
                        ]
                      }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      {escolas[0]}
                    </motion.p>
                  </>
                ) : (
                  <>
                    <motion.p 
                      className="text-6xl font-bold text-foreground mb-3"
                      animate={{ scale: [1, 1.05, 1] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      {count}
                    </motion.p>
                    <p className="text-xl text-muted-foreground mb-4">
                      novas matrículas fechadas!
                    </p>
                    <div className="flex flex-wrap justify-center gap-3">
                      {uniqueEscolas.map((escola, index) => (
                        <motion.span
                          key={escola}
                          className="text-base font-medium text-foreground px-4 py-2 bg-foreground/5 rounded-full"
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.4 + index * 0.1 }}
                        >
                          {escola}
                        </motion.span>
                      ))}
                    </div>
                  </>
                )}
              </motion.div>

              {/* Progress bar */}
              <motion.div 
                className="mt-8 h-2 bg-muted rounded-full overflow-hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                <motion.div
                  className="h-full bg-foreground/30"
                  initial={{ width: '100%' }}
                  animate={{ width: '0%' }}
                  transition={{ duration: displayDuration / 1000, ease: 'linear' }}
                />
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
