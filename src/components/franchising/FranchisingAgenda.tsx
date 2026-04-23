import { useState, useMemo } from 'react';
import { format, startOfWeek, addDays, isSameDay, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, Plus, MessageSquare, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { ReuniaoFormDialog } from './ReuniaoFormDialog';
import { ReuniaoFeedbackDialog } from './ReuniaoFeedbackDialog';
import type { Reuniao, CreateReuniaoData } from '@/hooks/useReunioesFranqueados';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';

interface Franqueado {
  user_id: string;
  nome: string;
}

interface FranchisingAgendaProps {
  reunioes: Reuniao[];
  franqueados: Franqueado[];
  userId: string;
  onCreateReuniao: (data: CreateReuniaoData, createdBy: string) => Promise<boolean>;
  onUpdateReuniao: (id: string, updates: Partial<Reuniao>) => Promise<boolean>;
  onDeleteReuniao: (id: string) => Promise<boolean>;
}

const statusConfig = {
  agendada: { label: 'Agendada', class: 'bg-blue-500/15 text-blue-600 dark:text-blue-400' },
  realizada: { label: 'Realizada', class: 'bg-green-500/15 text-green-600 dark:text-green-400' },
  cancelada: { label: 'Cancelada', class: 'bg-red-500/15 text-red-600 dark:text-red-400' },
};

export function FranchisingAgenda({ reunioes, franqueados, userId, onCreateReuniao, onUpdateReuniao, onDeleteReuniao }: FranchisingAgendaProps) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [formOpen, setFormOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackReuniao, setFeedbackReuniao] = useState<Reuniao | null>(null);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const reunioesByDay = useMemo(() => {
    const map = new Map<string, Reuniao[]>();
    days.forEach(day => {
      const key = format(day, 'yyyy-MM-dd');
      map.set(key, reunioes.filter(r => r.data_reuniao === key).sort((a, b) => a.horario.localeCompare(b.horario)));
    });
    return map;
  }, [reunioes, days]);

  const franqueadoMap = useMemo(() => new Map(franqueados.map(f => [f.user_id, f.nome])), [franqueados]);

  const handleCreate = async (data: CreateReuniaoData) => {
    await onCreateReuniao(data, userId);
  };

  const handleFinalize = (reuniao: Reuniao) => {
    setFeedbackReuniao(reuniao);
    setFeedbackOpen(true);
  };

  const handleFeedbackSubmit = async (id: string, feedback: string) => {
    await onUpdateReuniao(id, { status: 'realizada' as any, feedback });
  };

  const handleCancel = async (id: string) => {
    await onUpdateReuniao(id, { status: 'cancelada' as any });
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <CardTitle className="text-lg">Agenda de Reuniões</CardTitle>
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
            <Button size="sm" className="gap-1 ml-2" onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" /> Agendar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2">
            {days.map(day => {
              const key = format(day, 'yyyy-MM-dd');
              const dayReunioes = reunioesByDay.get(key) || [];
              const isToday = isSameDay(day, new Date());

              return (
                <div key={key} className={`min-h-[140px] rounded-lg border p-2 ${isToday ? 'border-primary bg-primary/5' : 'border-border'}`}>
                  <div className="text-center mb-2">
                    <p className="text-xs text-muted-foreground capitalize">
                      {format(day, 'EEE', { locale: ptBR })}
                    </p>
                    <p className={`text-sm font-bold ${isToday ? 'text-primary' : 'text-foreground'}`}>
                      {format(day, 'dd')}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    {dayReunioes.map(reuniao => {
                      const sc = statusConfig[reuniao.status];
                      return (
                        <div key={reuniao.id} className="rounded-md bg-muted/60 p-2 text-xs space-y-1 group relative">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-foreground">{reuniao.horario.slice(0, 5)}</span>
                            <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${sc.class}`}>
                              {sc.label}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground truncate" title={franqueadoMap.get(reuniao.franqueado_user_id)}>
                            {franqueadoMap.get(reuniao.franqueado_user_id) || 'Franqueado'}
                          </p>
                          <p className="text-foreground/80 truncate" title={reuniao.assunto}>{reuniao.assunto}</p>
                          {reuniao.status === 'agendada' && (
                            <div className="flex gap-1 mt-1">
                              <Button variant="outline" size="sm" className="h-6 text-[10px] px-2 gap-0.5" onClick={() => handleFinalize(reuniao)}>
                                <MessageSquare className="h-3 w-3" /> Finalizar
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-6 text-[10px] px-1.5 text-destructive">
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Cancelar reunião?</AlertDialogTitle>
                                    <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Voltar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleCancel(reuniao.id)}>Cancelar reunião</AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          )}
                          {reuniao.status === 'realizada' && reuniao.nps_nota !== null && (
                            <p className="text-[10px] text-muted-foreground">NPS: {reuniao.nps_nota}/5</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <ReuniaoFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleCreate}
        franqueados={franqueados}
      />

      <ReuniaoFeedbackDialog
        open={feedbackOpen}
        onOpenChange={setFeedbackOpen}
        reuniao={feedbackReuniao}
        onSubmit={handleFeedbackSubmit}
      />
    </motion.div>
  );
}
