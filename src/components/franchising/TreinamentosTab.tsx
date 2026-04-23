import { useState, useMemo, useEffect } from 'react';
import { format, startOfWeek, addDays, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, ChevronRight, Plus, Trash2, GraduationCap } from 'lucide-react';
import { motion } from 'framer-motion';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useTreinamentos } from '@/hooks/useTreinamentos';
import { TreinamentoFormDialog } from './TreinamentoFormDialog';
import { TreinamentoDetailDialog } from './TreinamentoDetailDialog';
import { TreinamentoRanking } from './TreinamentoRanking';
import { useAuth } from '@/contexts/AuthContext';

const SETOR_LABELS: Record<string, string> = {
  comercial: 'Comercial',
  pedagogico: 'Pedagógico',
  administrativo: 'Administrativo',
  gestao: 'Gestão',
  marketing: 'Marketing',
};

const SETOR_COLORS: Record<string, string> = {
  comercial: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  pedagogico: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
  administrativo: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  gestao: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  marketing: 'bg-pink-500/15 text-pink-600 dark:text-pink-400',
};

export function TreinamentosTab() {
  const { isAdmin } = useAuth();
  const {
    treinamentos, presencas, confirmacoes, loading,
    fetchPresencas, fetchConfirmacoes, createTreinamento, deleteTreinamento, savePresencas,
  } = useTreinamentos();

  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [formOpen, setFormOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedTreinamento, setSelectedTreinamento] = useState<typeof treinamentos[0] | null>(null);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const treinamentosByDay = useMemo(() => {
    const map = new Map<string, typeof treinamentos>();
    days.forEach(day => {
      const key = format(day, 'yyyy-MM-dd');
      map.set(key, treinamentos.filter(t => t.data_treinamento === key).sort((a, b) => a.horario.localeCompare(b.horario)));
    });
    return map;
  }, [treinamentos, days]);

  const openDetail = async (t: typeof treinamentos[0]) => {
    setSelectedTreinamento(t);
    await Promise.all([fetchPresencas(t.id), fetchConfirmacoes(t.id)]);
    setDetailOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Calendar */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" />
              Calendário de Treinamentos
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setWeekStart(prev => addDays(prev, -7))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium text-muted-foreground min-w-[180px] text-center">
                {format(days[0], "dd MMM", { locale: ptBR })} — {format(days[6], "dd MMM yyyy", { locale: ptBR })}
              </span>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setWeekStart(prev => addDays(prev, 7))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              {isAdmin && (
                <Button size="sm" className="gap-1 ml-2" onClick={() => setFormOpen(true)}>
                  <Plus className="h-4 w-4" /> Novo
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2">
              {days.map(day => {
                const key = format(day, 'yyyy-MM-dd');
                const dayTreinamentos = treinamentosByDay.get(key) || [];
                const isToday = isSameDay(day, new Date());

                return (
                  <div key={key} className={`min-h-[140px] rounded-lg border p-2 ${isToday ? 'border-primary bg-primary/5' : 'border-border'}`}>
                    <div className="text-center mb-2">
                      <p className="text-xs text-muted-foreground capitalize">{format(day, 'EEE', { locale: ptBR })}</p>
                      <p className={`text-sm font-bold ${isToday ? 'text-primary' : 'text-foreground'}`}>{format(day, 'dd')}</p>
                    </div>
                    <div className="space-y-1.5">
                      {dayTreinamentos.map(t => (
                        <div
                          key={t.id}
                          className="rounded-md bg-muted/60 p-2 text-xs space-y-1 cursor-pointer hover:bg-muted transition-colors group relative"
                          onClick={() => openDetail(t)}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-foreground">{t.horario.slice(0, 5)}</span>
                            <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${SETOR_COLORS[t.setor] || ''}`}>
                              {SETOR_LABELS[t.setor] || t.setor}
                            </Badge>
                          </div>
                          <p className="text-foreground/80 truncate font-medium" title={t.titulo}>{t.titulo}</p>
                          {isAdmin && (
                            <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-destructive">
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Excluir treinamento?</AlertDialogTitle>
                                    <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Voltar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => deleteTreinamento(t.id)}>Excluir</AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Ranking */}
      <TreinamentoRanking presencas={presencas} treinamentos={treinamentos} />

      {/* Dialogs */}
      <TreinamentoFormDialog open={formOpen} onOpenChange={setFormOpen} onSubmit={createTreinamento} />
      <TreinamentoDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        treinamento={selectedTreinamento}
        presencas={presencas}
        confirmacoes={confirmacoes}
        onSavePresencas={savePresencas}
        isAdmin={isAdmin}
      />
    </div>
  );
}
