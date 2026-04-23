import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import fiveLogo from '@/assets/five_logo_transparent.png';
import { Progress } from '@/components/ui/progress';
import { GlareCard } from '@/components/ui/glare-card';
import {
  PontosInfo,
  FranqueadoCategoria,
  getCategoryLabel,
  getCategoryColors,
} from '@/hooks/usePontos';

interface PontosCardProps {
  pontosInfo: PontosInfo;
  userName: string;
}

export function PontosCard({ pontosInfo, userName }: PontosCardProps) {
  const colors = getCategoryColors(pontosInfo.categoria);
  const catLabel = getCategoryLabel(pontosInfo.categoria);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, type: 'spring' }}
      className="w-full max-w-[420px]"
    >
      <GlareCard className="glare-card--pontos">
        <div
          className={`relative w-full aspect-[1.586/1] rounded-[10px] bg-gradient-to-br ${colors.gradient} p-5 flex flex-col justify-between overflow-hidden`}
        >
          {/* Decorative elements */}
          <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/5 blur-xl" />
          <div className="absolute -bottom-10 -left-8 h-32 w-32 rounded-full bg-white/5 blur-xl" />
          {pontosInfo.categoria === 'infinity' && (
            <>
              <div className="absolute right-10 top-1/2 h-20 w-20 rounded-full bg-yellow-400/10 blur-2xl animate-pulse-soft" />
              <div className="absolute inset-0 rounded-[10px] border border-yellow-400/15" />
            </>
          )}

          {/* Top row: chip + category */}
          <div className="relative z-[2] flex items-start justify-between">
            <div>
              <div className={`mb-2.5 h-7 w-10 rounded-md shadow-inner ${
                pontosInfo.categoria === 'black' || pontosInfo.categoria === 'infinity'
                  ? 'bg-gradient-to-br from-yellow-400/40 to-yellow-600/25 border border-yellow-500/20'
                  : 'bg-gradient-to-br from-yellow-300/60 to-yellow-500/40'
              }`} />
              <p className={`text-[10px] font-medium uppercase tracking-[0.2em] ${colors.text} opacity-80`}>
                Programa de Pontos
              </p>
            </div>
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.3, type: 'spring' }}
              className="flex flex-col items-center gap-1"
            >
              <img src={fiveLogo} alt="Five" className="h-14 opacity-50" />
              <div className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 backdrop-blur-sm">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${colors.accent}`}>
                  {catLabel}
                </span>
              </div>
            </motion.div>
          </div>

          {/* Points balance */}
          <div className="relative z-[2]">
            <p className={`text-[10px] ${colors.text} opacity-70`}>Saldo disponível</p>
            <motion.p
              className={`text-3xl font-black tracking-tight ${colors.accent}`}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              {pontosInfo.saldoDisponivel.toLocaleString('pt-BR')}
              <span className={`ml-1 text-sm font-medium ${colors.text} opacity-60`}>pts</span>
            </motion.p>
          </div>

          {/* Bottom row: name + semester points */}
          <div className="relative z-[2] flex items-end justify-between">
            <p className={`text-xs font-semibold uppercase tracking-wider ${colors.accent}`}>
              {userName}
            </p>
            <div className="text-right">
              <p className={`text-[10px] ${colors.text} opacity-60`}>Pontos no semestre</p>
              <p className={`text-base font-bold ${colors.accent}`}>
                {pontosInfo.totalPontosSemestre.toLocaleString('pt-BR')}
              </p>
            </div>
          </div>
        </div>
      </GlareCard>

      {/* Progress to next category */}
      {pontosInfo.proximaCategoria && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-4 max-w-[420px] rounded-xl border border-border bg-card p-4"
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-foreground">
                Próxima categoria
              </span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-bold text-primary">
                {getCategoryLabel(pontosInfo.proximaCategoria)}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              faltam {pontosInfo.pontosParaProxima.toLocaleString('pt-BR')} pts
            </span>
          </div>
          <Progress value={pontosInfo.progressoCategoria} className="h-2" />
          <p className="mt-1.5 text-xs text-muted-foreground">
            {pontosInfo.progressoCategoria.toFixed(0)}% concluído
          </p>
        </motion.div>
      )}
    </motion.div>
  );
}
