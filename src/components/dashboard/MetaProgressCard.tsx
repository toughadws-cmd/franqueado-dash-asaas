import { Target, TrendingUp, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Calendar, Zap } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { useMetas } from '@/hooks/useMetas';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

function getProgressColor(percentual: number) {
  if (percentual >= 100) return 'text-foreground font-semibold';
  if (percentual >= 50) return 'text-muted-foreground';
  return 'text-muted-foreground/70';
}

function getProgressBarColor(percentual: number) {
  if (percentual >= 100) return 'bg-foreground';
  if (percentual >= 50) return 'bg-foreground/60';
  return 'bg-foreground/40';
}

function getDiasRestantes(mes: number, ano: number): number {
  const hoje = new Date();
  const ultimoDiaMes = new Date(ano, mes, 0);
  const diffTime = ultimoDiaMes.getTime() - hoje.getTime();
  return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
}

function getMatriculasPorDia(faltam: number, diasRestantes: number): number {
  if (diasRestantes <= 0) return faltam;
  return Math.ceil(faltam / diasRestantes);
}

function getRitmoColor(matriculasPorDia: number): string {
  if (matriculasPorDia <= 2) return 'text-foreground';
  if (matriculasPorDia <= 5) return 'text-muted-foreground';
  return 'text-muted-foreground/70';
}

interface MetaProgressCardProps {
  escolaIds?: string[];
  livroIds?: string[];
}

export function MetaProgressCard({ escolaIds = [], livroIds = [] }: MetaProgressCardProps) {
  const { metas, loading, getMetaGeral, getEscolasAtingiram, getEscolasEmRisco, currentMonth, currentYear } = useMetas({
    escolaIds,
    livroIds,
  });
  const { isAdmin, profile } = useAuth();
  const [showDetails, setShowDetails] = useState(false);

  if (loading) {
    return (
      <Card className="col-span-full lg:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Target className="h-5 w-5" />
            Meta do Mês
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-1/2"></div>
            <div className="h-6 bg-muted rounded"></div>
            <div className="h-4 bg-muted rounded w-3/4"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // For non-admin users, show only their school's meta
  if (!isAdmin) {
    const escolaMeta = metas.find((m) => m.escola_id === profile?.escola_id);
    
    if (!escolaMeta) {
      return (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          <Card className="col-span-full lg:col-span-2 border-dashed">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Target className="h-5 w-5 text-muted-foreground" />
                Meta do Mês - {MONTH_NAMES[currentMonth - 1]} {currentYear}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">
                Nenhuma meta definida para este mês.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      );
    }

    const diasRestantes = getDiasRestantes(currentMonth, currentYear);
    const faltam = escolaMeta.valor - escolaMeta.realizado;
    const matriculasPorDia = getMatriculasPorDia(faltam, diasRestantes);

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15 }}
      >
        <Card className="col-span-full lg:col-span-2 transition-all duration-300 hover:shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <motion.div
                whileHover={{ rotate: 360 }}
                transition={{ duration: 0.5 }}
              >
                <Target className="h-5 w-5 text-primary" />
              </motion.div>
              Meta do Mês - {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <motion.span 
                className="text-2xl font-bold"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.3 }}
              >
                {escolaMeta.realizado}/{escolaMeta.valor}
              </motion.span>
              <motion.span 
                className={`text-lg font-semibold ${getProgressColor(escolaMeta.percentual)}`}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.4 }}
              >
                {escolaMeta.percentual}%
              </motion.span>
            </div>
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              style={{ originX: 0 }}
            >
              <Progress value={Math.min(escolaMeta.percentual, 100)} className="h-3" />
            </motion.div>
            
            {escolaMeta.percentual >= 100 ? (
              <motion.p 
                className="text-sm text-foreground font-medium"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4, delay: 0.6 }}
              >
                ✓ Parabéns! Meta atingida!
              </motion.p>
            ) : diasRestantes === 0 ? (
              <p className="text-sm text-muted-foreground">
                Último dia do mês! Faltam {faltam} matrículas.
              </p>
            ) : (
              <motion.div 
                className="flex flex-col gap-2 text-sm"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.5 }}
              >
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    {diasRestantes} {diasRestantes === 1 ? 'dia restante' : 'dias restantes'}
                  </span>
                </div>
                <div className={cn('flex items-center gap-1.5', getRitmoColor(matriculasPorDia))}>
                  <Zap className="h-4 w-4" />
                  <span>
                    Você precisa de <strong>{matriculasPorDia}</strong> {matriculasPorDia === 1 ? 'matrícula' : 'matrículas'}/dia para atingir a meta
                  </span>
                </div>
              </motion.div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  // Admin view - consolidated meta + details per school
  const { totalMeta, totalRealizado, percentual } = getMetaGeral();
  const escolasAtingiram = getEscolasAtingiram();
  const escolasEmRisco = getEscolasEmRisco();

  if (metas.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15 }}
      >
        <Card className="col-span-full lg:col-span-2 border-dashed">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Target className="h-5 w-5 text-muted-foreground" />
              Meta do Mês - {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              Nenhuma meta definida para este mês. 
              <a href="/metas" className="text-primary hover:underline ml-1">
                Definir metas →
              </a>
            </p>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  const sortedMetas = [...metas].sort((a, b) => b.percentual - a.percentual);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 }}
    >
      <Card className="col-span-full lg:col-span-2 transition-all duration-300 hover:shadow-lg">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <motion.div
              whileHover={{ rotate: 360 }}
              transition={{ duration: 0.5 }}
            >
              <Target className="h-5 w-5 text-primary" />
            </motion.div>
            Metas - {MONTH_NAMES[currentMonth - 1]} {currentYear}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Meta Geral */}
          {(() => {
            const diasRestantes = getDiasRestantes(currentMonth, currentYear);
            const faltamGeral = totalMeta - totalRealizado;
            const matriculasPorDiaGeral = getMatriculasPorDia(faltamGeral, diasRestantes);

            return (
              <motion.div 
                className="p-4 rounded-lg bg-muted/50 border border-border"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, delay: 0.2 }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-muted-foreground">Meta Geral</span>
                  <motion.span 
                    className={`text-lg font-semibold ${getProgressColor(percentual)}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, delay: 0.4 }}
                  >
                    {percentual}%
                  </motion.span>
                </div>
                <div className="flex items-center justify-between mb-2">
                  <motion.span 
                    className="text-2xl font-bold"
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                  >
                    {totalRealizado}/{totalMeta}
                  </motion.span>
                </div>
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.8, delay: 0.4 }}
                  style={{ originX: 0 }}
                >
                  <Progress value={Math.min(percentual, 100)} className="h-3" />
                </motion.div>
                
                {/* Dias restantes e ritmo necessário */}
                {percentual >= 100 ? (
                  <motion.p 
                    className="text-sm text-foreground font-medium mt-3"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.4, delay: 0.6 }}
                  >
                    ✓ Meta geral atingida!
                  </motion.p>
                ) : (
                  <motion.div 
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm mt-3"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.5 }}
                  >
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      {diasRestantes === 0 ? 'Último dia!' : `${diasRestantes} dias restantes`}
                    </span>
                    <span className={cn('flex items-center gap-1.5', getRitmoColor(matriculasPorDiaGeral))}>
                      <Zap className="h-4 w-4" />
                      {matriculasPorDiaGeral} matrículas/dia necessárias
                    </span>
                  </motion.div>
                )}
                
                <motion.div 
                  className="flex flex-wrap items-center gap-4 text-sm mt-3 pt-3 border-t border-border"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.4, delay: 0.6 }}
                >
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <TrendingUp className="h-4 w-4" />
                    {metas.length} escolas
                  </span>
                  {escolasAtingiram > 0 && (
                    <span className="flex items-center gap-1 text-foreground">
                      <CheckCircle2 className="h-4 w-4" />
                      {escolasAtingiram} atingiram
                    </span>
                  )}
                  {escolasEmRisco > 0 && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <AlertTriangle className="h-4 w-4" />
                      {escolasEmRisco} em risco
                    </span>
                  )}
                </motion.div>
              </motion.div>
            );
          })()}

          {/* Toggle button */}
          <motion.div
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
          >
            <Button
              variant="ghost"
              size="sm"
              className="w-full transition-all duration-200"
              onClick={() => setShowDetails(!showDetails)}
            >
              <motion.span
                animate={{ rotate: showDetails ? 180 : 0 }}
                transition={{ duration: 0.3 }}
                className="mr-2"
              >
                <ChevronDown className="h-4 w-4" />
              </motion.span>
              {showDetails ? 'Ocultar detalhes por escola' : 'Ver detalhes por escola'}
            </Button>
          </motion.div>

          {/* Per-school details */}
          <AnimatePresence>
            {showDetails && (
              <motion.div 
                className="space-y-3 pt-2"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
              >
                {sortedMetas.map((meta, index) => {
                  const diasRestantes = getDiasRestantes(currentMonth, currentYear);
                  const faltam = meta.valor - meta.realizado;
                  const matriculasPorDia = getMatriculasPorDia(faltam, diasRestantes);
                  const atingida = meta.percentual >= 100;

                  return (
                    <motion.div 
                      key={meta.id} 
                      className="space-y-1.5"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium truncate flex-1 mr-2">{meta.escola_nome}</span>
                        <span className="text-muted-foreground">
                          {meta.realizado}/{meta.valor}
                        </span>
                        <span className={cn('ml-2 font-semibold w-12 text-right', getProgressColor(meta.percentual))}>
                          {meta.percentual}%
                        </span>
                      </div>
                      <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          className={cn('absolute left-0 top-0 h-full rounded-full', getProgressBarColor(meta.percentual))}
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(meta.percentual, 100)}%` }}
                          transition={{ duration: 0.5, delay: index * 0.05 + 0.2 }}
                        />
                      </div>
                      {!atingida && diasRestantes > 0 && (
                        <div className={cn('text-xs flex items-center gap-1', getRitmoColor(matriculasPorDia))}>
                          <Zap className="h-3 w-3" />
                          {matriculasPorDia} matrículas/dia necessárias
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </motion.div>
  );
}
