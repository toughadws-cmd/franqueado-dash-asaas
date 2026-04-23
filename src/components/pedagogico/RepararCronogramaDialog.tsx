import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { CalendarIcon, AlertTriangle, Wrench, Trash2, Plus, Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { EscolaBloqueio } from '@/lib/brazilianHolidays';
import type { TurmaAula } from '@/hooks/useTurmas';

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

interface Props {
  open: boolean;
  onClose: () => void;
  turma: {
    id: string;
    nome: string;
    data_inicio: string | null;
    dias_semana: string | null;
    aula_atual: number;
    livro_id: string | null;
    horario: string | null;
  };
  totalAulas: number;
  bloqueios: EscolaBloqueio[];
  aulas?: TurmaAula[];
  onConfirm: (params: {
    turmaId: string;
    dataInicio: string;
    stepAtual: number;
    diaSemana: string;
    livroId?: string;
  }) => Promise<void>;
  onExcluirAula?: (aulaId: string) => Promise<{ error: any } | void>;
  onAdicionarAula?: (turmaId: string, data: string, step: number | null, observacao?: string) => Promise<{ error: any } | void>;
  onEditarData?: (aulaId: string, novaData: Date) => Promise<void>;
}

export function RepararCronogramaDialog({
  open, onClose, turma, totalAulas, bloqueios, aulas = [], onConfirm,
  onExcluirAula, onAdicionarAula, onEditarData,
}: Props) {
  const [tab, setTab] = useState<'regerar' | 'ajustar'>('regerar');

  // === Aba 1: Regerar tudo ===
  const [dataInicio, setDataInicio] = useState<Date | undefined>(
    turma.data_inicio ? new Date(turma.data_inicio + 'T12:00:00') : undefined
  );
  const [diaSemana, setDiaSemana] = useState<string>(turma.dias_semana || '');
  const [stepAtual, setStepAtual] = useState<number>(turma.aula_atual || 0);
  const [loading, setLoading] = useState(false);
  const [primeiraPresenca, setPrimeiraPresenca] = useState<string | null>(null);

  // === Aba 2: Ajustar individual ===
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editDateAulaId, setEditDateAulaId] = useState<string | null>(null);
  const [showAddExtra, setShowAddExtra] = useState(false);
  const [extraData, setExtraData] = useState<Date | undefined>(undefined);
  const [extraStep, setExtraStep] = useState<string>('none');
  const [extraObs, setExtraObs] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const aulasTurma = useMemo(
    () => aulas.filter(a => a.turma_id === turma.id).sort((a, b) => {
      // ordena por data, depois semana
      if (a.data_prevista !== b.data_prevista) return a.data_prevista.localeCompare(b.data_prevista);
      return (a.semana_numero || 0) - (b.semana_numero || 0);
    }),
    [aulas, turma.id]
  );

  useEffect(() => {
    if (!open || !turma.id) return;
    setTab('regerar');
    setDataInicio(turma.data_inicio ? new Date(turma.data_inicio + 'T12:00:00') : undefined);
    setDiaSemana(turma.dias_semana || '');
    setStepAtual(turma.aula_atual || 0);
    setShowAddExtra(false);
    setExtraData(undefined);
    setExtraStep('none');
    setExtraObs('');

    if (!turma.data_inicio) {
      (async () => {
        const { data } = await supabase
          .from('presencas')
          .select('data_aula')
          .eq('turma_id', turma.id)
          .order('data_aula', { ascending: true })
          .limit(1);
        if (data && data.length > 0) setPrimeiraPresenca(data[0].data_aula);
        else setPrimeiraPresenca(null);
      })();
    } else {
      setPrimeiraPresenca(null);
    }
  }, [open, turma.id, turma.data_inicio, turma.dias_semana, turma.aula_atual]);

  const handleAplicarSugestao = () => {
    if (primeiraPresenca) {
      const d = new Date(primeiraPresenca + 'T12:00:00');
      setDataInicio(d);
      const dow = d.getDay();
      const map: Record<number, string> = { 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex', 6: 'Sáb' };
      if (map[dow]) setDiaSemana(map[dow]);
    }
  };

  const handleConfirm = async () => {
    if (!dataInicio || !diaSemana) return;
    setLoading(true);
    try {
      await onConfirm({
        turmaId: turma.id,
        dataInicio: format(dataInicio, 'yyyy-MM-dd'),
        stepAtual,
        diaSemana,
        livroId: turma.livro_id || undefined,
      });
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleExcluir = async () => {
    if (!confirmDeleteId || !onExcluirAula) return;
    setActionLoading(true);
    try {
      await onExcluirAula(confirmDeleteId);
      setConfirmDeleteId(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddExtra = async () => {
    if (!extraData || !onAdicionarAula) return;
    setActionLoading(true);
    try {
      const stepNum = extraStep === 'none' ? null : parseInt(extraStep, 10);
      await onAdicionarAula(turma.id, format(extraData, 'yyyy-MM-dd'), stepNum, extraObs || undefined);
      setShowAddExtra(false);
      setExtraData(undefined);
      setExtraStep('none');
      setExtraObs('');
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditDate = async (aulaId: string, novaData: Date | undefined) => {
    if (!novaData || !onEditarData) return;
    setActionLoading(true);
    try {
      await onEditarData(aulaId, novaData);
      setEditDateAulaId(null);
    } finally {
      setActionLoading(false);
    }
  };

  const isValid = !!dataInicio && !!diaSemana && stepAtual >= 0 && stepAtual <= totalAulas;

  const stepOptions = Array.from({ length: totalAulas }, (_, i) => i + 1);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-primary" />
            Editor de Cronograma — {turma.nome}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as any)} className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="regerar">Regerar tudo</TabsTrigger>
            <TabsTrigger value="ajustar">Ajustar aulas individuais</TabsTrigger>
          </TabsList>

          {/* ============ ABA 1: REGERAR ============ */}
          <TabsContent value="regerar" className="space-y-4 overflow-y-auto pr-1">
            <div className="rounded-md bg-destructive/10 border border-destructive/30 p-3 text-sm space-y-1">
              <div className="flex items-center gap-2 font-medium text-destructive">
                <AlertTriangle className="h-4 w-4" />
                Atenção: regeração completa
              </div>
              <p className="text-xs text-muted-foreground">
                Esta ação <strong>apaga os registros de cronograma existentes</strong> e gera novamente
                as {totalAulas} aulas a partir da data de início informada. As <strong>presenças lançadas serão preservadas</strong>.
              </p>
            </div>

            {primeiraPresenca && (
              <div className="rounded-md bg-accent/40 border border-border p-3 text-xs">
                <p className="text-muted-foreground mb-2">
                  Sugestão automática: a primeira presença foi lançada em{' '}
                  <strong className="text-foreground">
                    {format(new Date(primeiraPresenca + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR })}
                  </strong>
                </p>
                <Button type="button" size="sm" variant="outline" onClick={handleAplicarSugestao}>
                  Usar essa data
                </Button>
              </div>
            )}

            <div className="space-y-2">
              <Label>Data de início real</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn('w-full justify-start text-left font-normal', !dataInicio && 'text-muted-foreground')}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dataInicio ? format(dataInicio, 'dd/MM/yyyy', { locale: ptBR }) : 'Selecione...'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent mode="single" selected={dataInicio} onSelect={setDataInicio} initialFocus locale={ptBR} />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Dia da semana</Label>
              <Select value={diaSemana} onValueChange={setDiaSemana}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {DIAS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Step atual (aulas já realizadas)</Label>
              <Input
                type="number" min={0} max={totalAulas} value={stepAtual}
                onChange={(e) => setStepAtual(Math.max(0, Math.min(totalAulas, Number(e.target.value) || 0)))}
              />
              <p className="text-xs text-muted-foreground">
                As {stepAtual} primeiras aulas serão marcadas como realizadas. As demais ficarão agendadas.
              </p>
            </div>

            <DialogFooter className="pt-2">
              <Button variant="outline" onClick={onClose} disabled={loading}>Cancelar</Button>
              <Button onClick={handleConfirm} disabled={!isValid || loading}>
                {loading ? 'Reparando...' : 'Regerar Cronograma'}
              </Button>
            </DialogFooter>
          </TabsContent>

          {/* ============ ABA 2: AJUSTAR INDIVIDUAL ============ */}
          <TabsContent value="ajustar" className="space-y-3 flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="rounded-md bg-primary/5 border border-primary/20 p-3 text-xs flex gap-2">
              <Lightbulb className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div>
                <strong className="text-foreground">Compensar 2 steps em 1 aula</strong> (ex: feriado emendado): exclua a aula do step que será absorvido.
                As aulas seguintes serão renumeradas. Registre a presença normalmente — use a observação da aula remanescente para anotar "cobre steps X e Y".
              </div>
            </div>

            <div className="flex justify-between items-center">
              <p className="text-sm text-muted-foreground">{aulasTurma.length} aulas no cronograma</p>
              <Button size="sm" onClick={() => setShowAddExtra(true)} disabled={!onAdicionarAula}>
                <Plus className="h-4 w-4 mr-1" /> Adicionar aula extra
              </Button>
            </div>

            {showAddExtra && (
              <div className="rounded-md border border-border p-3 space-y-3 bg-muted/30">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">Nova aula extra</Label>
                  <Button size="sm" variant="ghost" onClick={() => setShowAddExtra(false)}>Cancelar</Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">Data</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm" className={cn('w-full justify-start text-left font-normal', !extraData && 'text-muted-foreground')}>
                          <CalendarIcon className="mr-2 h-3 w-3" />
                          {extraData ? format(extraData, 'dd/MM/yyyy', { locale: ptBR }) : 'Selecione...'}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent mode="single" selected={extraData} onSelect={setExtraData} initialFocus locale={ptBR} />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <Label className="text-xs">Step de referência (opcional)</Label>
                    <Select value={extraStep} onValueChange={setExtraStep}>
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sem step</SelectItem>
                        {stepOptions.map(s => <SelectItem key={s} value={String(s)}>Step {s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Observação</Label>
                  <Textarea value={extraObs} onChange={(e) => setExtraObs(e.target.value)} rows={2} placeholder="Ex: reposição de feriado emendado" />
                </div>
                <Button size="sm" onClick={handleAddExtra} disabled={!extraData || actionLoading}>
                  {actionLoading ? 'Adicionando...' : 'Adicionar'}
                </Button>
              </div>
            )}

            <ScrollArea className="flex-1 border rounded-md">
              <Table>
                <TableHeader className="sticky top-0 bg-background z-10">
                  <TableRow>
                    <TableHead className="w-16">Step</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {aulasTurma.length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhuma aula no cronograma</TableCell></TableRow>
                  )}
                  {aulasTurma.map(a => {
                    const isExtra = (a as any).is_extra === true;
                    return (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-sm">
                          {a.step_numero > 0 ? a.step_numero : (a.semana_numero || '—')}
                        </TableCell>
                        <TableCell>
                          {format(new Date(a.data_prevista + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR })}
                        </TableCell>
                        <TableCell>
                          <Badge variant={a.status === 'realizada' ? 'default' : a.status === 'cancelada' ? 'destructive' : 'secondary'}>
                            {a.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {isExtra ? <Badge variant="outline" className="border-primary/40 text-primary">Extra</Badge> : <span className="text-xs text-muted-foreground">Regular</span>}
                        </TableCell>
                        <TableCell className="text-right space-x-1">
                          <Popover open={editDateAulaId === a.id} onOpenChange={(o) => !o && setEditDateAulaId(null)}>
                            <PopoverTrigger asChild>
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditDateAulaId(a.id)} title="Editar data">
                                <CalendarIcon className="h-3.5 w-3.5" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="end">
                              <CalendarComponent
                                mode="single"
                                selected={new Date(a.data_prevista + 'T12:00:00')}
                                onSelect={(d) => handleEditDate(a.id, d)}
                                initialFocus locale={ptBR}
                              />
                            </PopoverContent>
                          </Popover>
                          <Button
                            size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => setConfirmDeleteId(a.id)} disabled={!onExcluirAula} title="Excluir aula"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </ScrollArea>

            <DialogFooter className="pt-2">
              <Button variant="outline" onClick={onClose}>Fechar</Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>

      <AlertDialog open={!!confirmDeleteId} onOpenChange={(o) => !o && setConfirmDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir esta aula?</AlertDialogTitle>
            <AlertDialogDescription>
              A aula será removida e as aulas regulares posteriores serão renumeradas (steps decrementados em 1).
              Aulas com presenças lançadas não podem ser excluídas — apague as presenças primeiro.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionLoading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleExcluir} disabled={actionLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {actionLoading ? 'Excluindo...' : 'Excluir e renumerar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
