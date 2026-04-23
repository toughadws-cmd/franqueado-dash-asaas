import { useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Search, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { Aluno } from '@/hooks/useAlunos';
import type { Turma, TurmaAluno } from '@/hooks/useTurmas';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  alunos: Aluno[];
  turmas: Turma[];
  turmaAlunos: TurmaAluno[];
  addAlunoToTurma: (turmaId: string, alunoId: string) => Promise<{ error: any }>;
  removeAlunoFromTurma: (turmaId: string, alunoId: string) => Promise<{ error: any }>;
}

export function TransferAlunoDialog({ open, onOpenChange, alunos, turmas, turmaAlunos, addAlunoToTurma, removeAlunoFromTurma }: Props) {
  const [search, setSearch] = useState('');
  const [selectedAlunoId, setSelectedAlunoId] = useState<string | null>(null);
  const [selectedNewTurmaId, setSelectedNewTurmaId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // Alunos that are in at least one turma
  const alunosComTurma = useMemo(() => {
    const alunoIdsInTurma = new Set(turmaAlunos.map(ta => ta.aluno_id));
    return alunos.filter(a => a.status === 'ativo' && alunoIdsInTurma.has(a.id));
  }, [alunos, turmaAlunos]);

  const filtered = useMemo(() => {
    if (!search.trim()) return alunosComTurma;
    const q = search.toLowerCase();
    return alunosComTurma.filter(a => a.nome.toLowerCase().includes(q));
  }, [alunosComTurma, search]);

  const selectedAluno = alunos.find(a => a.id === selectedAlunoId);

  const currentTurmaAluno = useMemo(() => {
    if (!selectedAlunoId) return null;
    return turmaAlunos.find(ta => ta.aluno_id === selectedAlunoId);
  }, [selectedAlunoId, turmaAlunos]);

  const currentTurma = turmas.find(t => t.id === currentTurmaAluno?.turma_id);

  const availableTurmas = useMemo(() => {
    if (!currentTurma) return [];
    return turmas.filter(t =>
      t.id !== currentTurma.id &&
      t.status === 'aberta' &&
      t.escola_id === currentTurma.escola_id
    ).map(t => {
      const count = turmaAlunos.filter(ta => ta.turma_id === t.id).length;
      return { ...t, alunosCount: count };
    });
  }, [turmas, currentTurma, turmaAlunos]);

  const handleTransfer = async () => {
    if (!selectedAlunoId || !currentTurma || !selectedNewTurmaId) return;
    setLoading(true);
    const { error: removeErr } = await removeAlunoFromTurma(currentTurma.id, selectedAlunoId);
    if (removeErr) { setLoading(false); return; }
    const { error: addErr } = await addAlunoToTurma(selectedNewTurmaId, selectedAlunoId);
    if (addErr) { setLoading(false); return; }
    toast({ title: 'Transferência realizada!', description: `${selectedAluno?.nome} foi transferido com sucesso.` });
    setSelectedAlunoId(null);
    setSelectedNewTurmaId(null);
    setSearch('');
    setLoading(false);
    onOpenChange(false);
  };

  const handleClose = (v: boolean) => {
    if (!v) {
      setSelectedAlunoId(null);
      setSelectedNewTurmaId(null);
      setSearch('');
    }
    onOpenChange(v);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mudar Aluno de Turma</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Step 1: Select student */}
          <div>
            <Label className="text-sm font-medium">1. Selecione o aluno</Label>
            <div className="relative mt-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar aluno..."
                value={search}
                onChange={e => { setSearch(e.target.value); setSelectedAlunoId(null); setSelectedNewTurmaId(null); }}
                className="pl-9"
              />
            </div>
            {!selectedAlunoId && (
              <div className="mt-2 max-h-40 overflow-y-auto border rounded-md divide-y">
                {filtered.length === 0 && <p className="p-3 text-sm text-muted-foreground">Nenhum aluno encontrado</p>}
                {filtered.slice(0, 20).map(a => (
                  <button
                    key={a.id}
                    className="w-full text-left px-3 py-2 hover:bg-muted transition-colors text-sm"
                    onClick={() => { setSelectedAlunoId(a.id); setSearch(a.nome); setSelectedNewTurmaId(null); }}
                  >
                    {a.nome}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Current turma */}
          {selectedAluno && currentTurma && (
            <div>
              <Label className="text-sm font-medium">2. Turma atual</Label>
              <div className="mt-1 p-3 bg-muted rounded-lg space-y-1">
                <p className="font-medium text-foreground">{currentTurma.nome}</p>
                <div className="flex gap-2 flex-wrap text-xs text-muted-foreground">
                  {currentTurma.dias_semana && <span>{currentTurma.dias_semana}</span>}
                  {currentTurma.horario && <span>• {currentTurma.horario}</span>}
                  <span>• Step {currentTurma.aula_atual}</span>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: New turma */}
          {selectedAluno && currentTurma && (
            <div>
              <Label className="text-sm font-medium">3. Selecione a nova turma</Label>
              <div className="mt-1 max-h-48 overflow-y-auto border rounded-md divide-y">
                {availableTurmas.length === 0 && <p className="p-3 text-sm text-muted-foreground">Nenhuma turma disponível</p>}
                {availableTurmas.map(t => (
                  <button
                    key={t.id}
                    className={`w-full text-left px-3 py-2.5 hover:bg-muted transition-colors ${selectedNewTurmaId === t.id ? 'bg-primary/10 ring-1 ring-primary' : ''}`}
                    onClick={() => setSelectedNewTurmaId(t.id)}
                  >
                    <p className="font-medium text-sm text-foreground">{t.nome}</p>
                    <div className="flex gap-2 flex-wrap text-xs text-muted-foreground mt-0.5">
                      {t.dias_semana && <span>{t.dias_semana}</span>}
                      {t.horario && <span>• {t.horario}</span>}
                      <span className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {t.alunosCount}{t.max_alunos ? `/${t.max_alunos}` : ''}
                      </span>
                      {t.max_alunos && t.alunosCount >= t.max_alunos && (
                        <Badge variant="destructive" className="text-[10px] px-1 py-0">Lotada</Badge>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Confirm */}
          {selectedNewTurmaId && (
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{currentTurma?.nome}</span>
                <ArrowRight className="h-4 w-4" />
                <span className="font-medium text-foreground">{turmas.find(t => t.id === selectedNewTurmaId)?.nome}</span>
              </div>
              <Button onClick={handleTransfer} disabled={loading} size="sm">
                {loading ? 'Transferindo...' : 'Confirmar'}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
