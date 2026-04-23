import { useState } from 'react';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface FiveCardProps {
  totalMatriculasMes: number;
  liderNome: string;
  liderAvatarUrl?: string | null;
}

export function FiveCard({ totalMatriculasMes, liderNome, liderAvatarUrl }: FiveCardProps) {
  const [showRules, setShowRules] = useState(false);
  const saldo = totalMatriculasMes * 2.5;

  const initials = liderNome
    ? liderNome.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
    : '?';

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.1 }}
      className="relative w-full"
    >
      <div className="relative overflow-hidden rounded-[1.5rem] sm:rounded-[2rem] border border-white/10 bg-gradient-to-br from-zinc-900 via-neutral-900 to-black p-4 shadow-2xl sm:p-6 lg:p-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.04),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.02),transparent_30%)]" />
        <motion.div
          className="absolute inset-y-0 left-[-20%] w-1/3 -skew-x-12 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.06),transparent)]"
          animate={{ x: ['0%', '360%'] }}
          transition={{ duration: 4, repeat: Infinity, repeatDelay: 3, ease: 'easeInOut' }}
        />

        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-5">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-medium text-white/90">
                FiveCard
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/50">
                Premiação mensal em destaque
              </span>
              <button
                onClick={() => setShowRules(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/50 hover:bg-white/10 hover:text-white/70 transition-colors cursor-pointer"
              >
                <Info className="h-3 w-3" />
                Regras
              </button>
            </div>

            <div>
              <p className="mb-2 text-sm uppercase tracking-[0.18em] text-white/40">Saldo acumulado do mês</p>
              <motion.p
                key={saldo}
                initial={{ scale: 1.05 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                className="text-3xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-white to-white/70 sm:text-4xl lg:text-6xl"
              >
                R$ {saldo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </motion.p>
              <p className="mt-3 max-w-xl text-sm text-white/40 sm:text-base">
                O valor cresce automaticamente com o desempenho comercial do mês e mantém o ranking visível para toda a rede.
              </p>
            </div>
          </div>

          <div className="relative min-w-0 rounded-[1.5rem] border border-white/10 bg-white/5 p-5 shadow-lg backdrop-blur">
            <div className="flex flex-col items-center gap-3 text-center">
              <Avatar className="h-14 w-14 shrink-0">
                {liderAvatarUrl && <AvatarImage src={liderAvatarUrl} alt={liderNome} />}
                <AvatarFallback className="bg-white/10 text-white font-bold text-base">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-[0.18em] text-white/40">Prêmio para o 1º lugar</p>
                <p className="mt-2 truncate text-xl font-bold text-white">
                  {liderNome || 'Aguardando liderança do mês'}
                </p>
                <p className="mt-1 text-sm text-white/40">Quem lidera agora leva o destaque da FiveCard.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={showRules} onOpenChange={setShowRules}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Regras do FiveCard</DialogTitle>
          </DialogHeader>
          <ul className="space-y-3 text-sm text-muted-foreground list-disc pl-5">
            <li>O valor acumula <strong className="text-foreground">R$ 2,50</strong> por matrícula registrada no mês.</li>
            <li>O <strong className="text-foreground">1º lugar</strong> do ranking recebe o prêmio acumulado.</li>
            <li>O prêmio será pago <strong className="text-foreground">mediante comprovação de pagamento (comprovante)</strong>.</li>
            <li>O ranking é atualizado em tempo real conforme novas matrículas são registradas.</li>
          </ul>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
