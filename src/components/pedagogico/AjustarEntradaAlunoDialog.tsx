import { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader2, CheckCircle, XCircle, MinusCircle, AlertCircle } from 'lucide-react';
import { useTurmas, type TurmaAula } from '@/hooks/useTurmas';
import { usePresencas } from '@/hooks/usePresencas';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

type AttendanceChoice = 'none' | 'presente' | 'falta' | 'falta_justificada';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  turmaId: string;
  turmaAlunoId: string;
  alunoId: string;
  alunoNome: string;
  currentStepEntrada: number | null;
  turmaStepAtual: number; // current step (aula_atual on turma usually equals semana realizada)
  turmaAulas: TurmaAula[]; // already filtered to this turma is OK or full list
}

export function AjustarEntradaAlunoDialog({
  open, onOpenChange, turmaId, turmaAlunoId, alunoId, alunoNome,
  currentStepEntrada, turmaStepAtual, turmaAulas,
}: Props) {
  const { user } = useAuth();
  const { updateTurmaAlunoStepEntrada } = useTurmas();
  const { bulkUpsertPresenca } = usePresencas();

  const [stepEntrada, setStepEntrada] = useState<number>(currentStepEntrada || 1);
  const [choices, setChoices] = useState<Record<string, AttendanceChoice>>({}); // key: aula.id
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStepEntrada(currentStepEntrada || 1);
      setChoices({});
    }
  }, [open, currentStepEntrada]);

  // Past lessons of this turma between stepEntrada and current step
  const pastAulas = useMemo(() => {
    return turmaAulas
      .filter(a => a.turma_id === turmaId)
      .filter(a => a.step_numero >= stepEntrada && a.step_numero <= turmaStepAtual)
      .filter(a => a.status !== 'cancelada' && a.status !== 'reagendada')
      .sort((a, b) => a.semana_numero - b.semana_numero);
  }, [turmaAulas, turmaId, stepEntrada, turmaStepAtual]);

  const setAll = (v: AttendanceChoice) => {
    const next: Record<string, AttendanceChoice> = {};
    for (const a of pastAulas) next[a.id] = v;
    setChoices(next);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    // 1. Save step_entrada (only if changed)
    if (stepEntrada !== currentStepEntrada) {
      const { error } = await updateTurmaAlunoStepEntrada(turmaAlunoId, stepEntrada);
      if (error) { setSaving(false); return; }
    }

    // 2. Save retroactive attendance (only entries with explicit choice)
    const records = pastAulas
      .filter(a => choices[a.id] && choices[a.id] !== 'none')
      .map(a => {
        const choice = choices[a.id];
        const dataAula = a.data_realizada || a.data_prevista;
        return {
          turma_id: turmaId,
          aluno_id: alunoId,
          data_aula: dataAula,
          presente: choice === 'presente',
          tipo: choice as string,
          registrado_por: user.id,
        };
      });

    if (records.length > 0) {
      const { error } = await bulkUpsertPresenca(records);
      if (error) { setSaving(false); return; }
    }

    toast({
      title: 'Entrada ajustada',
      description: records.length > 0
        ? `Step de entrada salvo e ${records.length} presença(s) registrada(s).`
        : 'Step de entrada salvo.',
    });
    setSaving(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Ajustar entrada — {alunoNome}</DialogTitle>
          <DialogDescription>
            Defina a partir de qual Step este aluno faz parte da turma e, se quiser,
            lance as presenças retroativas das aulas já realizadas.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Block 1 — step_entrada */}
          <div className="space-y-2">
            <Label htmlFor="step_entrada">Aluno entrou no Step</Label>
            <Input
              id="step_entrada"
              type="number"
              min={1}
              max={turmaStepAtual || 22}
              value={stepEntrada}
              onChange={e => setStepEntrada(Math.max(1, Math.min(turmaStepAtual || 22, parseInt(e.target.value) || 1)))}
              className="w-32"
            />
            <p className="text-xs text-muted-foreground">
              A turma está atualmente no Step {turmaStepAtual}. Use 1 se o aluno
              acompanha desde o início.
            </p>
          </div>

          {/* Block 2 — retroactive attendance */}
          <div className="space-y-2 border-t pt-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <Label>Presenças retroativas (opcional)</Label>
              {pastAulas.length > 0 && (
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="outline" onClick={() => setAll('presente')}>
                    Todas presente
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setAll('falta')}>
                    Todas falta
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAll('none')}>
                    Limpar
                  </Button>
                </div>
              )}
            </div>

            {pastAulas.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/40 rounded-md p-3">
                <AlertCircle className="h-4 w-4" />
                Nenhuma aula passada entre o Step {stepEntrada} e o Step {turmaStepAtual}.
              </div>
            ) : (
              <ScrollArea className="max-h-[40vh] border rounded-md">
                <div className="p-2 space-y-1">
                  {pastAulas.map(a => {
                    const dataStr = a.data_realizada || a.data_prevista;
                    const choice = choices[a.id] || 'none';
                    return (
                      <div key={a.id} className="flex items-center justify-between gap-2 p-2 rounded-md hover:bg-muted/40">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-foreground">
                            Step {a.step_numero} • Semana {a.semana_numero}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {format(new Date(dataStr + 'T12:00:00'), 'dd/MM/yyyy')}
                          </div>
                        </div>
                        <Select value={choice} onValueChange={(v) => setChoices(prev => ({ ...prev, [a.id]: v as AttendanceChoice }))}>
                          <SelectTrigger className="w-[180px] h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">
                              <span className="flex items-center gap-2"><MinusCircle className="h-3.5 w-3.5 text-muted-foreground" />Sem registro</span>
                            </SelectItem>
                            <SelectItem value="presente">
                              <span className="flex items-center gap-2"><CheckCircle className="h-3.5 w-3.5 text-primary" />Presente</span>
                            </SelectItem>
                            <SelectItem value="falta">
                              <span className="flex items-center gap-2"><XCircle className="h-3.5 w-3.5 text-destructive" />Falta</span>
                            </SelectItem>
                            <SelectItem value="falta_justificada">
                              <span className="flex items-center gap-2"><AlertCircle className="h-3.5 w-3.5 text-muted-foreground" />Falta justificada</span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
            <p className="text-xs text-muted-foreground">
              Aulas marcadas com "Sem registro" serão ignoradas. Datas com presença
              já lançada serão substituídas pela nova escolha.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
