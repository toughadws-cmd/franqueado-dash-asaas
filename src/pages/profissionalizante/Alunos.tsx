import { useState, useEffect, useMemo } from 'react';
import { ProfissionalizanteLayout } from '@/components/layout/ProfissionalizanteLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useProfAlunos } from '@/hooks/useProfAlunos';
import { useProfCursos } from '@/hooks/useProfCursos';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';

export default function ProfAlunos() {
  const { isAdmin, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const [escolaId, setEscolaId] = useState<string | null>(null);

  useEffect(() => {
    if (!escolaId && escolaIds.length === 1) setEscolaId(escolaIds[0]);
    if (!escolaId && isAdmin && escolas.length) setEscolaId(escolas.find(e => e.ativa)?.id || null);
  }, [isAdmin, escolaIds, escolas, escolaId]);

  const { alunos, createAluno, updateAluno, deleteAluno } = useProfAlunos(escolaId);
  const { cursos } = useProfCursos(escolaId);

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>({});

  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    return alunos.filter(a => a.nome.toLowerCase().includes(s) || (a.email || '').toLowerCase().includes(s) || (a.cpf || '').includes(s));
  }, [alunos, search]);

  const openNew = () => {
    setEditing(null);
    setForm({
      nome: '', cpf: '', telefone: '', email: '', endereco: '', data_nascimento: '',
      curso_id: '', data_inicio: new Date().toISOString().slice(0, 10),
      plano_pagamento: 'parcelado', desconto_percentual: 0,
      responsavel_nome: '', responsavel_cpf: '', responsavel_telefone: '',
      observacoes: '', status: 'ativo',
    });
    setOpen(true);
  };

  const openEdit = (a: any) => {
    setEditing(a);
    setForm({ ...a });
    setOpen(true);
  };

  const save = async () => {
    if (!escolaId || !form.nome || !form.curso_id) return;
    if (editing) {
      await updateAluno.mutateAsync({
        id: editing.id,
        nome: form.nome,
        cpf: form.cpf || null,
        telefone: form.telefone || null,
        email: form.email || null,
        endereco: form.endereco || null,
        data_nascimento: form.data_nascimento || null,
        curso_id: form.curso_id,
        responsavel_nome: form.responsavel_nome || null,
        responsavel_cpf: form.responsavel_cpf || null,
        responsavel_telefone: form.responsavel_telefone || null,
        observacoes: form.observacoes || null,
        status: form.status || 'ativo',
        desconto_percentual: Number(form.desconto_percentual) || 0,
      });
    } else {
      await createAluno.mutateAsync({
        escola_id: escolaId,
        nome: form.nome,
        cpf: form.cpf || undefined,
        telefone: form.telefone || undefined,
        email: form.email || undefined,
        endereco: form.endereco || undefined,
        data_nascimento: form.data_nascimento || undefined,
        curso_id: form.curso_id,
        data_inicio: form.data_inicio,
        plano_pagamento: form.plano_pagamento,
        desconto_percentual: Number(form.desconto_percentual) || 0,
        responsavel_nome: form.responsavel_nome || undefined,
        responsavel_cpf: form.responsavel_cpf || undefined,
        responsavel_telefone: form.responsavel_telefone || undefined,
        observacoes: form.observacoes || undefined,
      });
    }
    setOpen(false);
  };

  return (
    <ProfissionalizanteLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Alunos</h1>
            <p className="text-sm text-muted-foreground">Cadastro de alunos com geração automática de parcelas</p>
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
            <Button onClick={openNew} disabled={!escolaId || cursos.length === 0}><Plus className="h-4 w-4 mr-2" />Novo Aluno</Button>
          </div>
        </div>

        {cursos.length === 0 && (
          <Card><CardContent className="py-6 text-center text-sm text-muted-foreground">Cadastre um curso primeiro para poder matricular alunos.</CardContent></Card>
        )}

        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="relative max-w-md">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por nome, CPF ou e-mail..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Curso</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhum aluno cadastrado</TableCell></TableRow>
                ) : filtered.map(a => {
                  const curso = cursos.find(c => c.id === a.curso_id);
                  return (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.nome}</TableCell>
                      <TableCell>{curso?.nome || '—'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{a.telefone || a.email || '—'}</TableCell>
                      <TableCell><Badge variant={a.status === 'ativo' ? 'default' : 'secondary'}>{a.status}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(a)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => { if (confirm('Excluir aluno e suas parcelas?')) deleteAluno.mutate(a.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing ? 'Editar Aluno' : 'Novo Aluno'}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div className="rounded-lg border border-border p-3 space-y-3">
                <h3 className="text-sm font-semibold">Dados pessoais</h3>
                <div><Label>Nome *</Label><Input value={form.nome || ''} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>CPF</Label><Input value={form.cpf || ''} onChange={(e) => setForm({ ...form, cpf: e.target.value })} /></div>
                  <div><Label>Data nascimento</Label><Input type="date" value={form.data_nascimento || ''} onChange={(e) => setForm({ ...form, data_nascimento: e.target.value })} /></div>
                  <div><Label>Telefone</Label><Input value={form.telefone || ''} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></div>
                  <div><Label>E-mail</Label><Input type="email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                </div>
                <div><Label>Endereço</Label><Input value={form.endereco || ''} onChange={(e) => setForm({ ...form, endereco: e.target.value })} /></div>
              </div>

              <div className="rounded-lg border border-border p-3 space-y-3">
                <h3 className="text-sm font-semibold">Curso e plano</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Curso *</Label>
                    <Select value={form.curso_id || ''} onValueChange={(v) => setForm({ ...form, curso_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {cursos.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Data de início</Label><Input type="date" value={form.data_inicio || ''} onChange={(e) => setForm({ ...form, data_inicio: e.target.value })} disabled={!!editing} /></div>
                  {!editing && (
                    <>
                      <div>
                        <Label>Plano</Label>
                        <Select value={form.plano_pagamento || 'parcelado'} onValueChange={(v) => setForm({ ...form, plano_pagamento: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="parcelado">Parcelado</SelectItem>
                            <SelectItem value="avista">À vista</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div><Label>Desconto (%)</Label><Input type="number" min={0} max={100} value={form.desconto_percentual || ''} onChange={(e) => setForm({ ...form, desconto_percentual: e.target.value })} /></div>
                    </>
                  )}
                  {editing && (
                    <div>
                      <Label>Status</Label>
                      <Select value={form.status || 'ativo'} onValueChange={(v) => setForm({ ...form, status: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ativo">Ativo</SelectItem>
                          <SelectItem value="trancado">Trancado</SelectItem>
                          <SelectItem value="cancelado">Cancelado</SelectItem>
                          <SelectItem value="formado">Formado</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                {!editing && <p className="text-xs text-muted-foreground">As parcelas serão geradas automaticamente com base no curso e no plano selecionado.</p>}
              </div>

              <div className="rounded-lg border border-border p-3 space-y-3">
                <h3 className="text-sm font-semibold">Responsável financeiro</h3>
                <div><Label>Nome</Label><Input value={form.responsavel_nome || ''} onChange={(e) => setForm({ ...form, responsavel_nome: e.target.value })} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label>CPF</Label><Input value={form.responsavel_cpf || ''} onChange={(e) => setForm({ ...form, responsavel_cpf: e.target.value })} /></div>
                  <div><Label>Telefone</Label><Input value={form.responsavel_telefone || ''} onChange={(e) => setForm({ ...form, responsavel_telefone: e.target.value })} /></div>
                </div>
              </div>

              <div><Label>Observações</Label><Textarea rows={2} value={form.observacoes || ''} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} /></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={save} disabled={!form.nome || !form.curso_id || createAluno.isPending || updateAluno.isPending}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProfissionalizanteLayout>
  );
}
