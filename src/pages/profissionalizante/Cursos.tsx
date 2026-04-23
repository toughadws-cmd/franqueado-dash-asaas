import { useState, useEffect } from 'react';
import { ProfissionalizanteLayout } from '@/components/layout/ProfissionalizanteLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useProfCursos } from '@/hooks/useProfCursos';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { Plus, Pencil, Trash2, BookOpen } from 'lucide-react';

const DIAS = [
  { v: 1, l: 'Seg' }, { v: 2, l: 'Ter' }, { v: 3, l: 'Qua' },
  { v: 4, l: 'Qui' }, { v: 5, l: 'Sex' }, { v: 6, l: 'Sáb' }, { v: 0, l: 'Dom' },
];

export default function ProfCursos() {
  const { isAdmin, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const [escolaId, setEscolaId] = useState<string | null>(null);

  useEffect(() => {
    if (!escolaId && escolaIds.length === 1) setEscolaId(escolaIds[0]);
    if (!escolaId && isAdmin && escolas.length) setEscolaId(escolas.find(e => e.ativa)?.id || null);
  }, [isAdmin, escolaIds, escolas, escolaId]);

  const { cursos, materiais, upsertCurso, deleteCurso, addMaterial, deleteMaterial } = useProfCursos(escolaId);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({});

  const [matOpen, setMatOpen] = useState(false);
  const [matCursoId, setMatCursoId] = useState<string | null>(null);
  const [matNome, setMatNome] = useState('');

  const openNew = () => {
    setEditing(null);
    setForm({
      nome: '', descricao: '', carga_horaria: 40,
      valor_mensalidade: 0, valor_matricula: 0, parcelas_padrao: 12, dia_vencimento: 10,
      dias_semana: [], horario_inicio: '19:00', horario_fim: '21:00', carga_horaria_aula: 2,
      ativo: true,
    });
    setOpen(true);
  };

  const openEdit = (c: any) => {
    setEditing(c);
    setForm({
      ...c,
      horario_inicio: c.horario_inicio || '19:00',
      horario_fim: c.horario_fim || '21:00',
    });
    setOpen(true);
  };

  const save = async () => {
    if (!escolaId) return;
    if (!form.nome) return;
    await upsertCurso.mutateAsync({
      id: editing?.id,
      escola_id: escolaId,
      nome: form.nome,
      descricao: form.descricao || null,
      carga_horaria: Number(form.carga_horaria) || null,
      valor_mensalidade: Number(form.valor_mensalidade) || 0,
      valor_matricula: Number(form.valor_matricula) || 0,
      parcelas_padrao: Number(form.parcelas_padrao) || 12,
      dia_vencimento: Number(form.dia_vencimento) || 10,
      dias_semana: form.dias_semana || [],
      horario_inicio: form.horario_inicio || null,
      horario_fim: form.horario_fim || null,
      carga_horaria_aula: Number(form.carga_horaria_aula) || 1,
      ativo: form.ativo !== false,
    });
    setOpen(false);
  };

  const toggleDia = (v: number) => {
    const cur = form.dias_semana || [];
    setForm({ ...form, dias_semana: cur.includes(v) ? cur.filter((x: number) => x !== v) : [...cur, v].sort() });
  };

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <ProfissionalizanteLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Cursos</h1>
            <p className="text-sm text-muted-foreground">Cadastro de cursos profissionalizantes e materiais</p>
          </div>
          <div className="flex gap-2 items-center">
            {isAdmin && (
              <Select value={escolaId || ''} onValueChange={setEscolaId}>
                <SelectTrigger className="w-[240px]"><SelectValue placeholder="Selecione a escola" /></SelectTrigger>
                <SelectContent>
                  {escolas.filter(e => e.ativa).map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Button onClick={openNew} disabled={!escolaId}><Plus className="h-4 w-4 mr-2" />Novo Curso</Button>
          </div>
        </div>

        {cursos.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">Nenhum curso cadastrado. Clique em "Novo Curso" para começar.</CardContent></Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {cursos.map(c => {
              const mats = materiais.filter(m => m.curso_id === c.id);
              return (
                <Card key={c.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <CardTitle className="text-base flex items-center gap-2"><BookOpen className="h-4 w-4" /> {c.nome}</CardTitle>
                        {c.descricao && <p className="text-xs text-muted-foreground mt-1">{c.descricao}</p>}
                      </div>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(c)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => { if (confirm('Excluir este curso?')) deleteCurso.mutate(c.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="secondary">Mens. {fmt(Number(c.valor_mensalidade) || 0)}</Badge>
                      <Badge variant="secondary">Mat. {fmt(Number(c.valor_matricula) || 0)}</Badge>
                      <Badge variant="outline">{c.parcelas_padrao}x · venc. dia {c.dia_vencimento}</Badge>
                    </div>
                    {(c.dias_semana?.length > 0 || c.horario_inicio) && (
                      <div className="text-xs text-muted-foreground">
                        {c.dias_semana?.map(d => DIAS.find(x => x.v === d)?.l).filter(Boolean).join(', ')} {c.horario_inicio && `· ${c.horario_inicio}-${c.horario_fim}`}
                      </div>
                    )}
                    <div className="pt-2 border-t border-border/40">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-medium">Materiais ({mats.length})</span>
                        <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => { setMatCursoId(c.id); setMatNome(''); setMatOpen(true); }}><Plus className="h-3 w-3 mr-1" />Add</Button>
                      </div>
                      {mats.length === 0 ? (
                        <p className="text-xs text-muted-foreground">Nenhum material</p>
                      ) : (
                        <ul className="space-y-1">
                          {mats.map(m => (
                            <li key={m.id} className="flex items-center justify-between text-xs">
                              <span>{m.nome}</span>
                              <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => deleteMaterial.mutate(m.id)}><Trash2 className="h-3 w-3" /></Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Curso dialog */}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing ? 'Editar Curso' : 'Novo Curso'}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Nome *</Label>
                <Input value={form.nome || ''} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
              </div>
              <div>
                <Label>Descrição</Label>
                <Textarea rows={2} value={form.descricao || ''} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Carga horária total (h)</Label><Input type="number" value={form.carga_horaria || ''} onChange={(e) => setForm({ ...form, carga_horaria: e.target.value })} /></div>
                <div><Label>Carga horária por aula (h)</Label><Input type="number" step="0.5" value={form.carga_horaria_aula || ''} onChange={(e) => setForm({ ...form, carga_horaria_aula: e.target.value })} /></div>
              </div>
              <div className="rounded-lg border border-border p-3 space-y-3">
                <h3 className="text-sm font-semibold">Valores</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Valor mensalidade</Label><Input type="number" step="0.01" value={form.valor_mensalidade || ''} onChange={(e) => setForm({ ...form, valor_mensalidade: e.target.value })} /></div>
                  <div><Label>Valor matrícula</Label><Input type="number" step="0.01" value={form.valor_matricula || ''} onChange={(e) => setForm({ ...form, valor_matricula: e.target.value })} /></div>
                  <div><Label>Parcelas padrão</Label><Input type="number" value={form.parcelas_padrao || ''} onChange={(e) => setForm({ ...form, parcelas_padrao: e.target.value })} /></div>
                  <div><Label>Dia de vencimento</Label><Input type="number" min={1} max={28} value={form.dia_vencimento || ''} onChange={(e) => setForm({ ...form, dia_vencimento: e.target.value })} /></div>
                </div>
              </div>
              <div className="rounded-lg border border-border p-3 space-y-3">
                <h3 className="text-sm font-semibold">Horário das aulas</h3>
                <div>
                  <Label>Dias da semana</Label>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {DIAS.map(d => (
                      <Button key={d.v} type="button" variant={form.dias_semana?.includes(d.v) ? 'default' : 'outline'} size="sm" onClick={() => toggleDia(d.v)}>{d.l}</Button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>Horário início</Label><Input type="time" value={form.horario_inicio || ''} onChange={(e) => setForm({ ...form, horario_inicio: e.target.value })} /></div>
                  <div><Label>Horário fim</Label><Input type="time" value={form.horario_fim || ''} onChange={(e) => setForm({ ...form, horario_fim: e.target.value })} /></div>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={save} disabled={!form.nome || upsertCurso.isPending}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Material dialog */}
        <Dialog open={matOpen} onOpenChange={setMatOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Adicionar Material</DialogTitle></DialogHeader>
            <div><Label>Nome do material</Label><Input value={matNome} onChange={(e) => setMatNome(e.target.value)} /></div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setMatOpen(false)}>Cancelar</Button>
              <Button onClick={async () => {
                if (!matCursoId || !matNome.trim()) return;
                const ordem = materiais.filter(m => m.curso_id === matCursoId).length;
                await addMaterial.mutateAsync({ curso_id: matCursoId, nome: matNome.trim(), ordem });
                setMatOpen(false);
              }} disabled={!matNome.trim() || addMaterial.isPending}>Adicionar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProfissionalizanteLayout>
  );
}
