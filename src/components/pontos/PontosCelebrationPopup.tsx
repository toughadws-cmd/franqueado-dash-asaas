import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Gift } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { fireCelebrationConfetti } from '@/lib/confetti';

interface Doacao {
  id: string;
  titulo: string;
  pontos: number;
}

export function PontosCelebrationPopup() {
  const { user, loading, dataLoaded, isFranqueado } = useAuth();
  const [doacao, setDoacao] = useState<Doacao | null>(null);

  useEffect(() => {
    if (!user || loading || !dataLoaded || !isFranqueado) return;
    const check = async () => {
      const { data } = await supabase
        .from('pontos_doacoes')
        .select('id, titulo, pontos')
        .eq('user_id', user.id)
        .eq('vista', false)
        .order('created_at', { ascending: true })
        .limit(1) as any;
      if (data && data.length > 0) {
        setDoacao(data[0]);
        fireCelebrationConfetti();
      }
    };
    check();
  }, [user, loading, dataLoaded, isFranqueado]);

  const markVista = async () => {
    if (!doacao) return;
    await supabase
      .from('pontos_doacoes')
      .update({ vista: true } as any)
      .eq('id', doacao.id);
    setDoacao(null);
    // Check for more
    if (user) {
      const { data } = await supabase
        .from('pontos_doacoes')
        .select('id, titulo, pontos')
        .eq('user_id', user.id)
        .eq('vista', false)
        .order('created_at', { ascending: true })
        .limit(1) as any;
      if (data && data.length > 0) {
        setDoacao(data[0]);
        fireCelebrationConfetti();
      }
    }
  };

  if (!doacao) return null;

  return (
    <AnimatePresence>
      <Dialog open onOpenChange={() => markVista()}>
        <DialogContent className="sm:max-w-md text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="flex flex-col items-center gap-4 py-4"
          >
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-yellow-500/10">
              <Gift className="h-10 w-10 text-yellow-500" />
            </div>
            <h2 className="text-2xl font-bold text-foreground">🎉 Parabéns!</h2>
            <p className="text-lg text-muted-foreground">
              Você recebeu <span className="font-bold text-primary">{doacao.pontos} pontos</span>
            </p>
            <p className="text-sm font-medium text-foreground">{doacao.titulo}</p>
            <Button onClick={markVista} className="mt-2">
              Incrível! 🎊
            </Button>
          </motion.div>
        </DialogContent>
      </Dialog>
    </AnimatePresence>
  );
}
