import { useRef, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Gift, X, PartyPopper } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fireSmallConfetti } from '@/lib/confetti';

interface ScratchCardProps {
  isVisible: boolean;
  onClose: () => void;
  prize: string;
}

export function ScratchCard({ isVisible, onClose, prize }: ScratchCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isScratching, setIsScratching] = useState(false);
  const scratchedRef = useRef(0);

  const CARD_W = 280;
  const CARD_H = 180;

  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = CARD_W;
    canvas.height = CARD_H;

    // Silver overlay
    const gradient = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    gradient.addColorStop(0, '#C0C0C0');
    gradient.addColorStop(0.5, '#D8D8D8');
    gradient.addColorStop(1, '#A8A8A8');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    // "Raspe aqui" text
    ctx.fillStyle = '#888';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✨ Raspe aqui! ✨', CARD_W / 2, CARD_H / 2 + 6);

    scratchedRef.current = 0;
    setIsRevealed(false);
  }, []);

  useEffect(() => {
    if (isVisible) {
      setTimeout(initCanvas, 100);
    }
  }, [isVisible, initCanvas]);

  const scratch = (x: number, y: number) => {
    const canvas = canvasRef.current;
    if (!canvas || isRevealed) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    scratchedRef.current++;

    // Check if enough scratched (lower threshold for mobile)
    if (scratchedRef.current > 40 && !isRevealed) {
      setIsRevealed(true);
      fireSmallConfetti();
    }
  };

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = CARD_W / rect.width;
    const scaleY = CARD_H / rect.height;

    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: (touch.clientX - rect.left) * scaleX,
        y: (touch.clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setIsScratching(true);
    const { x, y } = getPos(e);
    scratch(x, y);
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isScratching) return;
    e.preventDefault();
    const { x, y } = getPos(e);
    scratch(x, y);
  };

  const handleEnd = () => setIsScratching(false);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="relative mx-4 max-w-sm overflow-hidden rounded-2xl border border-border bg-card p-6 text-center shadow-2xl"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 18 }}
          >
            <button onClick={onClose} className="absolute right-3 top-3 text-muted-foreground hover:text-foreground z-10">
              <X className="h-5 w-5" />
            </button>

            <div className="mb-4 flex items-center justify-center gap-2">
              <Gift className="h-6 w-6 text-primary" />
              <h3 className="text-lg font-bold text-foreground">Raspe e Ganhe!</h3>
            </div>

            {/* Scratch area */}
            <div className="relative mx-auto rounded-xl border-2 border-dashed border-primary/30 bg-gradient-to-br from-primary/5 to-primary/10 p-4"
              style={{ width: CARD_W + 16, height: CARD_H + 16 }}
            >
              {/* Prize underneath */}
              <div className="absolute inset-4 flex flex-col items-center justify-center gap-2">
                <PartyPopper className="h-10 w-10 text-yellow-500" />
                <p className="text-lg font-black text-foreground">{prize}</p>
                <p className="text-xs text-muted-foreground">Parabéns! 🎁</p>
              </div>

              {/* Canvas overlay */}
              <canvas
                ref={canvasRef}
                className="absolute inset-4 cursor-pointer rounded-lg touch-none"
                style={{ width: CARD_W, height: CARD_H }}
                onMouseDown={handleStart}
                onMouseMove={handleMove}
                onMouseUp={handleEnd}
                onMouseLeave={handleEnd}
                onTouchStart={handleStart}
                onTouchMove={handleMove}
                onTouchEnd={handleEnd}
              />
            </div>

            {isRevealed && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4"
              >
                <p className="mb-3 text-sm text-muted-foreground">
                  Seu prêmio será enviado pela equipe Five! 🚀
                </p>
                <Button onClick={onClose} className="w-full">
                  Fechar
                </Button>
              </motion.div>
            )}

            {!isRevealed && (
              <p className="mt-3 text-xs text-muted-foreground animate-pulse">
                Arraste o dedo ou mouse para raspar
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
