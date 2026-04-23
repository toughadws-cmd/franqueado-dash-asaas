import { useState, useEffect, useMemo } from 'react';
import { ProfissionalizanteLayout } from '@/components/layout/ProfissionalizanteLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useProfReceitas } from '@/hooks/useProfReceitas';
import { useProfDespesas } from '@/hooks/useProfDespesas';
import { useProfAlunos } from '@/hooks/useProfAlunos';
import { useAuth } from '@/contexts/AuthContext';
import { useEscolas } from '@/hooks/useEscolas';
import { Plus, CheckCircle, Trash2, AlertCircle, Calendar, DollarSign, TrendingUp, TrendingDown } from 'lucide-react';

const FORMAS = ['PIX', 'Dinheiro', 'Cartão de Crédito', 'Cartão de Débito', 'Boleto', 'Transferência'];

export default function ProfFinanceiro() {
  const { isAdmin, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const [escolaId, setEscolaId] = useState<string | null>(null);

  useEffect(() => {
    if (!escolaId && escolaIds.length === 1) setEscolaId(escolaIds[0]);
    if (!escolaId && isAdmin && escolas.length) setEscolaId(escolas.find(e => e.ativa)?.id || null);
  }, [isAdmin, escolaIds, escolas, escolaId]);

  const { receitas, baixar: baixarRec, remove: removeRec, create: createRec } = useProfReceitas(escolaId);
  const { despesas, baixar: baixarDesp, remove: removeDesp, create: createDesp } = useProfDespesas(escolaId);
  const { alunos } = useProfAlunos(escolaId);

  const hoje = new Date().toISOString().slice(0, 10);
  const mesAtual = hoje.slice(0, 7);

  const stats = useMemo(() => {
    const vencidas = receitas.filter(r => !r.pago && !r.cancelado && r.data_vencimento < hoje);
    const hojeArr = receitas.filter(r => !r.pago && !r.cancelado && r.data_vencimento === hoje);
    const aVencer = receitas.filter(r => !r.pago && !r.cancelado && r.data_vencimento > hoje);
    const recebidoMes = receitas.filter(r => r.pago && r.data_pagamento?.startsWith(mesAtual)).reduce((s, r) => s + Number(r.valor_pago), 0);
    const pagoMes = despesas.filter(d => d.pago && d.data_pagamento?.startsWith(mesAtual)).reduce((s, d) => s + Number(d.valor_pago), 0);
    return {
      vencidas: vencidas.reduce((s, r) => s + Number(r.valor), 0),
      vencidasCount: vencidas.length,
      hoje: hojeArr.reduce((s, r) => s + Number(r.valor), 0),
      hojeCount: hojeArr.length,
      aVencer: aVencer.reduce((s, r) => s + Number(r.valor), 0),
      aVencerCount: aVencer.length,
      recebidoMes,
      pagoMes,
      saldo: recebidoMes - pagoMes,
    };
  }, [receitas, despesas, hoje, mesAtual]);

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Pagamento dialog
  const [pagDialog, setPagDialog] = useState<{ tipo: 'receita' | 'despesa'; item: any } | null>(null);
  const [pagForm, setPagForm] = useState<any>({});

  const openPagamento = (tipo: 'receita' | 'despesa', item: any) => {
    setPagForm({ valor_pago: item.valor, forma_pagamento: 'PIX', data_pagamento: hoje });
    setPagDialog({ tipo, item });
  };
  const confirmPagamento = async () => {
    if (!pagDialog) return;
    if (pagDialog.tipo === 'receita') await baixarRec.mutateAsync({ id: pagDialog.item.id, ...pagForm });
    else await baixarDesp.mutateAsync({ id: pagDialog.item.id, ...pagForm });
    setPagDialog(null);
  };

  // New entry dialogs
  const [newRecOpen, setNewRecOpen] = useState(false);
  const [newRec, setNewRec] = useState<any>({});
  const [newDespOpen, setNewDespOpen] = useState(false);
  const [newDesp, setNewDesp] = useState<any>({});

  const saveNewRec = async () => {
    if (!escolaId || !newRec.descricao || !newRec.valor || !newRec.data_vencimento) return;
    await createRec.mutateAsync({
      escola_id: escolaId,
      tipo: newRec.tipo || 'outros',
      descricao: newRec.descricao,
      valor: Number(newRec.valor),
      data_vencimento: newRec.data_vencimento,
      aluno_id: newRec.aluno_id || null,
    });
    setNewRecOpen(false);
    setNewRec({});
  };
  const saveNewDesp = async () => {
    if (!escolaId || !newDesp.descricao || !newDesp.valor || !newDesp.data_vencimento) return;
    await createDesp.mutateAsync({
      escola_id: escolaId,
      descricao: newDesp.descricao,
      categoria: newDesp.categoria || null,
      favorecido: newDesp.favorecido || null,
      valor: Number(newDesp.valor),
      data_vencimento: newDesp.data_vencimento,
    });
    setNewDespOpen(false);
    setNewDesp({});
  };

  const renderStatus = (item: any) => {
    if (item.cancelado) return <Badge variant="secondary">Cancelado</Badge>;
    if (item.pago) return <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">Pago</Badge>;
    if (item.data_vencimento < hoje) return <Badge variant="destructive">Vencido</Badge>;
    if (item.data_vencimento === hoje) return <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">Hoje</Badge>;
    return <Badge variant="outline">A vencer</Badge>;
  };

  return (
    <ProfissionalizanteLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold">Financeiro</h1>
            <p className="text-sm text-muted-foreground">Gestão financeira do módulo profissionalizante</p>
          </div>
          {isAdmin && (
            <Select value={escolaId || ''} onValueChange={setEscolaId}>
              <SelectTrigger className="w-[240px]"><SelectValue placeholder="Selecione a escola" /></SelectTrigger>
              <SelectContent>
                {escolas.filter(e => e.ativa).map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="border-destructive/40">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Vencidos</span><AlertCircle className="h-4 w-4 text-destructive" /></div>
              <div className="text-xl font-bold text-destructive mt-1">{fmt(stats.vencidas)}</div>
              <div className="text-xs text-muted-foreground">{stats.vencidasCount} parcelas</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Hoje</span><Calendar className="h-4 w-4 text-muted-foreground" /></div>
              <div className="text-xl font-bold mt-1">{fmt(stats.hoje)}</div>
              <div className="text-xs text-muted-foreground">{stats.hojeCount} parcelas</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">A Vencer</span><DollarSign className="h-4 w-4 text-muted-foreground" /></div>
              <div className="text-xl font-bold mt-1">{fmt(stats.aVencer)}</div>
              <div className="text-xs text-muted-foreground">{stats.aVencerCount} parcelas</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Saldo do mês</span>{stats.saldo >= 0 ? <TrendingUp className="h-4 w-4 text-emerald-500" /> : <TrendingDown className="h-4 w-4 text-destructive" />}</div>
              <div className={`text-xl font-bold mt-1 ${stats.saldo >= 0 ? 'text-emerald-500' : 'text-destructive'}`}>{fmt(stats.saldo)}</div>
              <div className="text-xs text-muted-foreground">Recebido: {fmt(stats.recebidoMes)}</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="receitas">
          <TabsList>
            <TabsTrigger value="receitas">Receitas ({receitas.length})</TabsTrigger>
            <TabsTrigger value="despesas">Despesas ({despesas.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="receitas">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Receitas</CardTitle>
                <Button size="sm" onClick={() => { setNewRec({ data_vencimento: hoje, tipo: 'outros' }); setNewRecOpen(true); }}><Plus className="h-4 w-4 mr-1" />Nova Receita</Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Descrição</TableHead>
                      <TableHead>Aluno</TableHead>
                      <TableHead>Vencimento</TableHead>
                      <TableHead>Valor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {receitas.length === 0 ? (
                      <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhuma receita lançada</TableCell></TableRow>
                    ) : receitas.map(r => {
                      const aluno = alunos.find(a => a.id === r.aluno_id);
                      return (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium text-sm">{r.descricao}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{aluno?.nome || '—'}</TableCell>
                          <TableCell className="text-xs">{new Date(r.data_vencimento + 'T00:00:00').toLocaleDateString('pt-BR')}</TableCell>
                          <TableCell className="font-medium">{fmt(Number(r.valor))}</TableCell>
                          <TableCell>{renderStatus(r)}</TableCell>
                          <TableCell className="text-right">
                            {!r.pago && !r.cancelado && (
                              <Button size="sm" variant="outline" className="h-7" onClick={() => openPagamento('receita', r)}><CheckCircle className="h-3.5 w-3.5 mr-1" />Receber</Button>
                            )}
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive ml-1" onClick={() => { if (confirm('Excluir lançamento?')) removeRec.mutate(r.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="despesas">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Despesas</CardTitle>
                <Button size="sm" onClick={() => { setNewDesp({ data_vencimento: hoje }); setNewDespOpen(true); }}><Plus className="h-4 w-4 mr-1" />Nova Despesa</Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Descrição</TableHead>
                      <TableHead>Categoria</TableHead>
                      <TableHead>Favorecido</TableHead>
                      <TableHead>Vencimento</TableHead>
                      <TableHead>Valor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {despesas.length === 0 ? (
                      <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Nenhuma despesa lançada</TableCell></TableRow>
                    ) : despesas.map(d => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium text-sm">{d.descricao}</TableCell>
                        <TableCell className="text-xs">{d.categoria || '—'}</TableCell>
                        <TableCell className="text-xs">{d.favorecido || '—'}</TableCell>
                        <TableCell className="text-xs">{new Date(d.data_vencimento + 'T00:00:00').toLocaleDateString('pt-BR')}</TableCell>
                        <TableCell className="font-medium">{fmt(Number(d.valor))}</TableCell>
                        <TableCell>{renderStatus(d)}</TableCell>
                        <TableCell className="text-right">
                          {!d.pago && !d.cancelado && (
                            <Button size="sm" variant="outline" className="h-7" onClick={() => openPagamento('despesa', d)}><CheckCircle className="h-3.5 w-3.5 mr-1" />Pagar</Button>
                          )}
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive ml-1" onClick={() => { if (confirm('Excluir despesa?')) removeDesp.mutate(d.id); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Pagamento dialog */}
        <Dialog open={!!pagDialog} onOpenChange={(o) => !o && setPagDialog(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>{pagDialog?.tipo === 'receita' ? 'Lançar Recebimento' : 'Lançar Pagamento'}</DialogTitle></DialogHeader>
            {pagDialog && (
              <div className="space-y-3">
                <div className="text-sm text-muted-foreground">{pagDialog.item.descricao}</div>
                <div><Label>Valor</Label><Input type="number" step="0.01" value={pagForm.valor_pago || ''} onChange={(e) => setPagForm({ ...pagForm, valor_pago: Number(e.target.value) })} /></div>
                <div><Label>Data do pagamento</Label><Input type="date" value={pagForm.data_pagamento || ''} onChange={(e) => setPagForm({ ...pagForm, data_pagamento: e.target.value })} /></div>
                <div>
                  <Label>Forma de pagamento</Label>
                  <Select value={pagForm.forma_pagamento} onValueChange={(v) => setPagForm({ ...pagForm, forma_pagamento: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{FORMAS.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setPagDialog(null)}>Cancelar</Button>
              <Button onClick={confirmPagamento}>Confirmar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* New receita */}
        <Dialog open={newRecOpen} onOpenChange={setNewRecOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Receita</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Descrição *</Label><Input value={newRec.descricao || ''} onChange={(e) => setNewRec({ ...newRec, descricao: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Valor *</Label><Input type="number" step="0.01" value={newRec.valor || ''} onChange={(e) => setNewRec({ ...newRec, valor: e.target.value })} /></div>
                <div><Label>Vencimento *</Label><Input type="date" value={newRec.data_vencimento || ''} onChange={(e) => setNewRec({ ...newRec, data_vencimento: e.target.value })} /></div>
              </div>
              <div>
                <Label>Aluno (opcional)</Label>
                <Select value={newRec.aluno_id || 'none'} onValueChange={(v) => setNewRec({ ...newRec, aluno_id: v === 'none' ? null : v })}>
                  <SelectTrigger><SelectValue placeholder="Sem aluno" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Nenhum —</SelectItem>
                    {alunos.map(a => <SelectItem key={a.id} value={a.id}>{a.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setNewRecOpen(false)}>Cancelar</Button>
              <Button onClick={saveNewRec}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* New despesa */}
        <Dialog open={newDespOpen} onOpenChange={setNewDespOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Despesa</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Descrição *</Label><Input value={newDesp.descricao || ''} onChange={(e) => setNewDesp({ ...newDesp, descricao: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Categoria</Label><Input value={newDesp.categoria || ''} onChange={(e) => setNewDesp({ ...newDesp, categoria: e.target.value })} /></div>
                <div><Label>Favorecido</Label><Input value={newDesp.favorecido || ''} onChange={(e) => setNewDesp({ ...newDesp, favorecido: e.target.value })} /></div>
                <div><Label>Valor *</Label><Input type="number" step="0.01" value={newDesp.valor || ''} onChange={(e) => setNewDesp({ ...newDesp, valor: e.target.value })} /></div>
                <div><Label>Vencimento *</Label><Input type="date" value={newDesp.data_vencimento || ''} onChange={(e) => setNewDesp({ ...newDesp, data_vencimento: e.target.value })} /></div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setNewDespOpen(false)}>Cancelar</Button>
              <Button onClick={saveNewDesp}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ProfissionalizanteLayout>
  );
}
