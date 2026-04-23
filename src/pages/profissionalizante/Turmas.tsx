import { useState, useMemo } from 'react';
import { ProfissionalizanteLayout } from '@/components/layout/ProfissionalizanteLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Plus, Calendar, Users, Trash2, ChevronLeft, ChevronRight, ClipboardCheck, UserPlus } from 'lucide-react';
import { useProfTurmas } from '@/hooks/useProfTurmas';
import { useProfCursos } from '@/hooks/useProfCursos';
import { useProfAlunos } from '@/hooks/useProfAlunos';
import { useProfPresencas } from '@/hooks/useProfPresencas';
import { useEscolas } from '@/hooks/useEscolas';
import { useAuth } from '@/contexts/AuthContext';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function startOfWeek(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay());
  return x;
}

export default function ProfTurmas() {
  const { isAdmin, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const [escolaFiltro, setEscolaFiltro] = useState<string>(isAdmin ? '' : (escolaIds[0] || ''));
  const escolaId = escolaFiltro || null;

  const { turmas, turmaAlunos, aulas, createTurma, deleteTurma, addAlunoTurma, removeAlunoTurma } = useProfTurmas(escolaId);
  const { cursos } = useProfCursos(escolaId);
  const { alunos } = useProfAlunos(escolaId);

  const [openNew, setOpenNew] = useState(false);
  const [form, setForm] = useState({
    nome: '', curso_id: '', escola_id: escolaId || '',
    dias_semana: [] as number[], horario_inicio: '19:00', horario_fim: '20:30',
    vagas: 20, data_inicio: new Date().toISOString().slice(0, 10), total_aulas: 40,
  });

  const [weekRef, setWeekRef] = useState(new Date());
  const weekStart = useMemo(() => startOfWeek(weekRef), [weekRef]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart); d.setDate(d.getDate() + i); return d;
  }), [weekStart]);

  const [chamadaTurma, setChamadaTurma] = useState<{ turmaId: string; aulaId: string; dataAula: string } | null>(null);
  const [alunosTurmaDialog, setAlunosTurmaDialog] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!form.nome || !form.curso_id || !form.escola_id || !form.dias_semana.length) {
      toast.error('Preencha nome, curso, escola e dias');
      return;
    }
    await createTurma.mutateAsync({
      nome: form.nome, curso_id: form.curso_id, escola_id: form.escola_id,
      dias_semana: form.dias_semana,
      horario_inicio: form.horario_inicio, horario_fim: form.horario_fim,
      vagas: form.vagas, data_inicio: form.data_inicio, total_aulas: form.total_aulas,
    });
    setOpenNew(false);
    setForm({ ...form, nome: '', curso_id: '', dias_semana: [] });
  };

  const aulasNaSemana = (turmaId: string) => {
    const ini = weekDays[0].toISOString().slice(0, 10);
    const fim = weekDays[6].toISOString().slice(0, 10);
    return aulas.filter(a => a.turma_id === turmaId && a.data_aula >= ini && a.data_aula <= fim);
  };

  return (
    <ProfissionalizanteLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Turmas</h1>
            <p className="text-sm text-muted-foreground">Gestão de turmas, calendário semanal e chamada</p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Select value={escolaFiltro || 'all'} onValueChange={(v) => setEscolaFiltro(v === 'all' ? '' : v)}>
                <SelectTrigger className="w-[200px]"><SelectValue placeholder="Escola" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as escolas</SelectItem>
                  {escolas.map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Button onClick={() => { setForm({ ...form, escola_id: escolaId || '' }); setOpenNew(true); }} className="gap-2">
              <Plus className="h-4 w-4" /> Nova turma
            </Button>
          </div>
        </div>

        <Tabs defaultValue="lista">
          <TabsList>
            <TabsTrigger value="lista">Lista de turmas</TabsTrigger>
            <TabsTrigger value="calendario">Calendário semanal</TabsTrigger>
          </TabsList>

          <TabsContent value="lista" className="space-y-3">
            {turmas.length === 0 && (
              <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Nenhuma turma criada ainda.</CardContent></Card>
            )}
            {turmas.map(t => {
              const curso = cursos.find(c => c.id === t.curso_id);
              const vinculados = turmaAlunos.filter(ta => ta.turma_id === t.id && ta.status === 'ativo');
              const aulasT = aulas.filter(a => a.turma_id === t.id);
              const realizadas = aulasT.filter(a => a.status === 'realizada').length;
              return (
                <Card key={t.id}>
                  <CardContent className="p-4 flex items-center justify-between flex-wrap gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{t.nome}</span>
                        <Badge variant="outline">{curso?.nome}</Badge>
                        <Badge>{t.dias_semana.map(d => DIAS[d]).join(', ')}</Badge>
                        {t.horario_inicio && <Badge variant="secondary">{t.horario_inicio.slice(0, 5)}–{t.horario_fim?.slice(0, 5)}</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {vinculados.length}/{t.vagas} alunos · Step {realizadas}/{aulasT.length} · início {t.data_inicio}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => setAlunosTurmaDialog(t.id)} className="gap-2">
                        <UserPlus className="h-4 w-4" /> Alunos
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => deleteTurma.mutate(t.id)} className="text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="calendario" className="space-y-3">
            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={() => { const d = new Date(weekRef); d.setDate(d.getDate() - 7); setWeekRef(d); }}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium">
                {weekDays[0].toLocaleDateString('pt-BR')} – {weekDays[6].toLocaleDateString('pt-BR')}
              </span>
              <Button variant="outline" size="sm" onClick={() => { const d = new Date(weekRef); d.setDate(d.getDate() + 7); setWeekRef(d); }}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-7 gap-2">
              {weekDays.map((d, i) => {
                const iso = d.toISOString().slice(0, 10);
                const cardsHoje = turmas.flatMap(t => aulasNaSemana(t.id).filter(a => a.data_aula === iso).map(a => ({ turma: t, aula: a })));
                return (
                  <div key={i} className="space-y-2 min-h-[120px] rounded-lg border border-border/50 p-2">
                    <div className="text-xs font-semibold text-center">
                      {DIAS[d.getDay()]} {d.getDate()}/{d.getMonth() + 1}
                    </div>
                    {cardsHoje.map(({ turma, aula }) => {
                      const vinc = turmaAlunos.filter(ta => ta.turma_id === turma.id && ta.status === 'ativo').length;
                      const realiz = aulas.filter(a => a.turma_id === turma.id && a.status === 'realizada').length;
                      const total = aulas.filter(a => a.turma_id === turma.id).length;
                      return (
                        <button
                          key={aula.id}
                          onClick={() => setChamadaTurma({ turmaId: turma.id, aulaId: aula.id, dataAula: aula.data_aula })}
                          className="w-full text-left rounded-md bg-primary/10 hover:bg-primary/20 transition-colors p-2 text-xs space-y-1"
                        >
                          <div className="font-semibold truncate">{turma.nome}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {turma.horario_inicio?.slice(0, 5)} · {vinc} aluno(s)
                          </div>
                          <Badge variant={aula.status === 'realizada' ? 'default' : 'secondary'} className="text-[9px]">
                            Step {realiz}/{total}
                          </Badge>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialog: Nova turma */}
      <Dialog open={openNew} onOpenChange={setOpenNew}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Nova turma</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Label>Nome</Label><Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></div>
            {isAdmin && (
              <div><Label>Escola</Label>
                <Select value={form.escola_id} onValueChange={v => setForm({ ...form, escola_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
                  <SelectContent>{escolas.map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div><Label>Curso</Label>
              <Select value={form.curso_id} onValueChange={v => setForm({ ...form, curso_id: v })}>
                <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
                <SelectContent>{cursos.filter(c => !form.escola_id || c.escola_id === form.escola_id).map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label>Dias da semana</Label>
              <div className="flex gap-2 flex-wrap mt-1">
                {DIAS.map((d, i) => (
                  <label key={i} className="flex items-center gap-1 text-sm cursor-pointer">
                    <Checkbox
                      checked={form.dias_semana.includes(i)}
                      onCheckedChange={(c) => setForm({ ...form, dias_semana: c ? [...form.dias_semana, i] : form.dias_semana.filter(x => x !== i) })}
                    /> {d}
                  </label>
                ))}
              </div>
            </div>
            <div><Label>Início</Label><Input type="time" value={form.horario_inicio} onChange={e => setForm({ ...form, horario_inicio: e.target.value })} /></div>
            <div><Label>Fim</Label><Input type="time" value={form.horario_fim} onChange={e => setForm({ ...form, horario_fim: e.target.value })} /></div>
            <div><Label>Vagas</Label><Input type="number" value={form.vagas} onChange={e => setForm({ ...form, vagas: +e.target.value })} /></div>
            <div><Label>Data início</Label><Input type="date" value={form.data_inicio} onChange={e => setForm({ ...form, data_inicio: e.target.value })} /></div>
            <div><Label>Total de aulas</Label><Input type="number" value={form.total_aulas} onChange={e => setForm({ ...form, total_aulas: +e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenNew(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={createTurma.isPending}>Criar turma</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Alunos da turma */}
      <Dialog open={!!alunosTurmaDialog} onOpenChange={(o) => !o && setAlunosTurmaDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Alunos da turma</DialogTitle></DialogHeader>
          {alunosTurmaDialog && (() => {
            const turma = turmas.find(t => t.id === alunosTurmaDialog);
            const vinc = turmaAlunos.filter(ta => ta.turma_id === alunosTurmaDialog && ta.status === 'ativo');
            const cursoId = turma?.curso_id;
            const disponiveis = alunos.filter(a => a.curso_id === cursoId && !vinc.some(v => v.aluno_id === a.id));
            return (
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium mb-2">Vinculados ({vinc.length}/{turma?.vagas})</h4>
                  {vinc.length === 0 && <p className="text-xs text-muted-foreground">Nenhum.</p>}
                  {vinc.map(v => {
                    const a = alunos.find(al => al.id === v.aluno_id);
                    return (
                      <div key={v.id} className="flex items-center justify-between py-1 text-sm">
                        <span>{a?.nome}</span>
                        <Button size="sm" variant="ghost" onClick={() => removeAlunoTurma.mutate(v.id)} className="text-destructive h-7 px-2">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
                <div>
                  <h4 className="text-sm font-medium mb-2">Adicionar (mesmo curso)</h4>
                  {disponiveis.length === 0 && <p className="text-xs text-muted-foreground">Nenhum aluno disponível.</p>}
                  {disponiveis.map(a => (
                    <div key={a.id} className="flex items-center justify-between py-1 text-sm">
                      <span>{a.nome}</span>
                      <Button size="sm" variant="outline" onClick={() => vinc.length < (turma?.vagas || 20) && addAlunoTurma.mutate({ turma_id: alunosTurmaDialog, aluno_id: a.id })} className="h-7">
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Dialog: Chamada */}
      {chamadaTurma && (
        <ChamadaDialog
          open={!!chamadaTurma}
          onClose={() => setChamadaTurma(null)}
          turmaId={chamadaTurma.turmaId}
          aulaId={chamadaTurma.aulaId}
          dataAula={chamadaTurma.dataAula}
          alunosVinculados={turmaAlunos.filter(ta => ta.turma_id === chamadaTurma.turmaId && ta.status === 'ativo').map(ta => alunos.find(a => a.id === ta.aluno_id)!).filter(Boolean)}
        />
      )}
    </ProfissionalizanteLayout>
  );
}

function ChamadaDialog({ open, onClose, turmaId, aulaId, dataAula, alunosVinculados }: any) {
  const { presencas, lancarChamada } = useProfPresencas(turmaId);
  const presencasDia = presencas.filter(p => p.data_aula === dataAula);
  const [registros, setRegistros] = useState<Record<string, 'presente' | 'falta' | 'justificada'>>(() => {
    const r: any = {};
    alunosVinculados.forEach((a: any) => {
      r[a.id] = (presencasDia.find(p => p.aluno_id === a.id)?.status as any) || 'presente';
    });
    return r;
  });

  const salvar = async () => {
    await lancarChamada.mutateAsync({
      turma_id: turmaId, data_aula: dataAula, aula_id: aulaId,
      registros: alunosVinculados.map((a: any) => ({ aluno_id: a.id, status: registros[a.id] || 'presente' })),
    });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5" /> Chamada — {dataAula}</DialogTitle></DialogHeader>
        <div className="space-y-2 max-h-[60vh] overflow-y-auto">
          {alunosVinculados.length === 0 && <p className="text-sm text-muted-foreground">Nenhum aluno vinculado.</p>}
          {alunosVinculados.map((a: any) => (
            <div key={a.id} className="flex items-center justify-between py-1">
              <span className="text-sm">{a.nome}</span>
              <Select value={registros[a.id] || 'presente'} onValueChange={(v: any) => setRegistros({ ...registros, [a.id]: v })}>
                <SelectTrigger className="w-[140px] h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="presente">Presente</SelectItem>
                  <SelectItem value="falta">Falta</SelectItem>
                  <SelectItem value="justificada">Justificada</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} disabled={lancarChamada.isPending || !alunosVinculados.length}>Salvar chamada</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
