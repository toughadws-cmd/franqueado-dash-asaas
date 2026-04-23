import { useEffect, useState } from "react";
import { useSistemaFive } from "@/contexts/SistemaFiveContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, ArrowRightLeft, Pencil, Power } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SistemaFiveContas() {
  const { empresaSelecionada } = useSistemaFive();
  const { toast } = useToast();
  const [contas, setContas] = useState<any[]>([]);
  const [transferencias, setTransferencias] = useState<any[]>([]);
  const [openConta, setOpenConta] = useState(false);
  const [openTransf, setOpenTransf] = useState(false);
  const [editConta, setEditConta] = useState<any>(null);
  const [formConta, setFormConta] = useState({ nome: '', tipo: 'banco', saldo_inicial: '' });
  const [formTransf, setFormTransf] = useState({ conta_origem_id: '', conta_destino_id: '', valor: '', descricao: '' });

  const fetchContas = async () => {
    if (!empresaSelecionada) return;
    const [c, t] = await Promise.all([
      supabase.from('sf_contas_bancarias').select('*').eq('empresa_id', empresaSelecionada.id).order('nome'),
      supabase.from('sf_transferencias').select('*').eq('empresa_id', empresaSelecionada.id).order('created_at', { ascending: false }).limit(20),
    ]);
    setContas(c.data || []);
    setTransferencias(t.data || []);
  };

  useEffect(() => { fetchContas(); }, [empresaSelecionada]);

  const handleCreateOrEdit = async () => {
    if (!formConta.nome.trim() || !empresaSelecionada) return;
    if (editConta) {
      await supabase.from('sf_contas_bancarias').update({ nome: formConta.nome, tipo: formConta.tipo }).eq('id', editConta.id);
      toast({ title: "Conta atualizada" });
    } else {
      const si = Number(formConta.saldo_inicial) || 0;
      await supabase.from('sf_contas_bancarias').insert({ empresa_id: empresaSelecionada.id, nome: formConta.nome, tipo: formConta.tipo, saldo_inicial: si, saldo_atual: si });
      toast({ title: "Conta criada" });
    }
    setFormConta({ nome: '', tipo: 'banco', saldo_inicial: '' }); setOpenConta(false); setEditConta(null); fetchContas();
  };

  const handleToggleAtiva = async (conta: any) => {
    await supabase.from('sf_contas_bancarias').update({ ativa: !conta.ativa }).eq('id', conta.id);
    toast({ title: conta.ativa ? "Conta desativada" : "Conta reativada" });
    fetchContas();
  };

  const handleTransfer = async () => {
    if (!formTransf.conta_origem_id || !formTransf.conta_destino_id || !formTransf.valor || !empresaSelecionada) return;
    if (formTransf.conta_origem_id === formTransf.conta_destino_id) { toast({ title: "Selecione contas diferentes", variant: "destructive" }); return; }
    const val = Number(formTransf.valor);
    const origem = contas.find(c => c.id === formTransf.conta_origem_id);
    const destino = contas.find(c => c.id === formTransf.conta_destino_id);
    if (!origem || !destino) return;

    await Promise.all([
      supabase.from('sf_contas_bancarias').update({ saldo_atual: Number(origem.saldo_atual) - val }).eq('id', origem.id),
      supabase.from('sf_contas_bancarias').update({ saldo_atual: Number(destino.saldo_atual) + val }).eq('id', destino.id),
      supabase.from('sf_transferencias').insert({ empresa_id: empresaSelecionada.id, conta_origem_id: origem.id, conta_destino_id: destino.id, valor: val, descricao: formTransf.descricao || null }),
    ]);
    toast({ title: "Transferência realizada" });
    setFormTransf({ conta_origem_id: '', conta_destino_id: '', valor: '', descricao: '' }); setOpenTransf(false); fetchContas();
  };

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const getContaNome = (id: string) => contas.find(c => c.id === id)?.nome || '-';

  if (!empresaSelecionada) return <p className="text-muted-foreground p-4">Selecione uma empresa.</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-2xl font-bold text-foreground">Contas Bancárias</h2>
        <div className="flex gap-2">
          <Dialog open={openTransf} onOpenChange={setOpenTransf}>
            <DialogTrigger asChild><Button size="sm" variant="outline"><ArrowRightLeft className="h-4 w-4 mr-1" /> Transferir</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Transferência entre contas</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Origem</Label><Select value={formTransf.conta_origem_id} onValueChange={v => setFormTransf({ ...formTransf, conta_origem_id: v })}><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent>{contas.filter(c => c.ativa).map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Destino</Label><Select value={formTransf.conta_destino_id} onValueChange={v => setFormTransf({ ...formTransf, conta_destino_id: v })}><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger><SelectContent>{contas.filter(c => c.ativa).map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Valor</Label><Input type="number" value={formTransf.valor} onChange={e => setFormTransf({ ...formTransf, valor: e.target.value })} /></div>
                <div><Label>Descrição</Label><Input value={formTransf.descricao} onChange={e => setFormTransf({ ...formTransf, descricao: e.target.value })} /></div>
                <Button onClick={handleTransfer} className="w-full">Transferir</Button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={openConta} onOpenChange={(o) => { setOpenConta(o); if (!o) { setEditConta(null); setFormConta({ nome: '', tipo: 'banco', saldo_inicial: '' }); } }}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nova Conta</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editConta ? 'Editar Conta' : 'Nova Conta'}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Nome *</Label><Input value={formConta.nome} onChange={e => setFormConta({ ...formConta, nome: e.target.value })} /></div>
                <div><Label>Tipo</Label><Select value={formConta.tipo} onValueChange={v => setFormConta({ ...formConta, tipo: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="banco">Banco</SelectItem><SelectItem value="caixa">Caixa</SelectItem></SelectContent></Select></div>
                {!editConta && <div><Label>Saldo Inicial</Label><Input type="number" value={formConta.saldo_inicial} onChange={e => setFormConta({ ...formConta, saldo_inicial: e.target.value })} /></div>}
                <Button onClick={handleCreateOrEdit} className="w-full">{editConta ? 'Salvar' : 'Criar'}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card><CardContent className="p-0">
        <Table>
          <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Tipo</TableHead><TableHead>Saldo</TableHead><TableHead>Status</TableHead><TableHead className="w-24">Ações</TableHead></TableRow></TableHeader>
          <TableBody>
            {contas.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhuma conta</TableCell></TableRow> : contas.map(c => (
              <TableRow key={c.id} className={!c.ativa ? 'opacity-50' : ''}>
                <TableCell className="font-medium">{c.nome}</TableCell>
                <TableCell className="capitalize">{c.tipo}</TableCell>
                <TableCell className="font-semibold">{fmt(Number(c.saldo_atual))}</TableCell>
                <TableCell><Badge variant={c.ativa ? 'default' : 'secondary'}>{c.ativa ? 'Ativa' : 'Inativa'}</Badge></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditConta(c); setFormConta({ nome: c.nome, tipo: c.tipo, saldo_inicial: '' }); setOpenConta(true); }}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleToggleAtiva(c)}>
                      <Power className={`h-3.5 w-3.5 ${c.ativa ? 'text-destructive' : 'text-green-500'}`} />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent></Card>

      {transferencias.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-semibold mb-3">Histórico de Transferências</h3>
            <Table>
              <TableHeader><TableRow><TableHead>Origem</TableHead><TableHead>Destino</TableHead><TableHead>Valor</TableHead><TableHead>Descrição</TableHead><TableHead>Data</TableHead></TableRow></TableHeader>
              <TableBody>
                {transferencias.map((t: any) => (
                  <TableRow key={t.id}>
                    <TableCell className="text-xs">{getContaNome(t.conta_origem_id)}</TableCell>
                    <TableCell className="text-xs">{getContaNome(t.conta_destino_id)}</TableCell>
                    <TableCell className="text-xs font-medium">{fmt(Number(t.valor))}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{t.descricao || '-'}</TableCell>
                    <TableCell className="text-xs">{t.created_at?.slice(0, 10)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
