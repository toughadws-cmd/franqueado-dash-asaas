import { useEffect, useState } from "react";
import { SistemaFiveLayout } from "@/components/layout/SistemaFiveLayout";
import { useSistemaFive } from "@/contexts/SistemaFiveContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SistemaFiveProdutos() {
  const { empresaSelecionada } = useSistemaFive();
  const { toast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ nome: '', descricao: '', preco: '', categoria: '' });

  const fetchData = async () => {
    if (!empresaSelecionada) return;
    const { data } = await supabase.from('sf_produtos').select('*').eq('empresa_id', empresaSelecionada.id).order('nome');
    setItems(data || []);
  };

  useEffect(() => { fetchData(); }, [empresaSelecionada]);
  const resetForm = () => { setForm({ nome: '', descricao: '', preco: '', categoria: '' }); setEditId(null); };

  const handleSave = async () => {
    if (!form.nome.trim() || !empresaSelecionada) return;
    const payload = { nome: form.nome, descricao: form.descricao || null, preco: Number(form.preco) || 0, categoria: form.categoria || null };
    if (editId) {
      await supabase.from('sf_produtos').update(payload).eq('id', editId);
      toast({ title: "Produto atualizado" });
    } else {
      await supabase.from('sf_produtos').insert({ ...payload, empresa_id: empresaSelecionada.id });
      toast({ title: "Produto criado" });
    }
    resetForm(); setOpen(false); fetchData();
  };

  const handleEdit = (p: any) => {
    setForm({ nome: p.nome, descricao: p.descricao || '', preco: String(p.preco), categoria: p.categoria || '' });
    setEditId(p.id); setOpen(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('sf_produtos').delete().eq('id', id);
    toast({ title: "Produto excluído" }); fetchData();
  };

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const filtered = items.filter(p => p.nome.toLowerCase().includes(search.toLowerCase()));

  if (!empresaSelecionada) return <SistemaFiveLayout><p className="text-muted-foreground">Selecione uma empresa.</p></SistemaFiveLayout>;

  return (
    <SistemaFiveLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">Produtos / Serviços</h2>
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm(); }}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Produto</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editId ? 'Editar' : 'Novo'} Produto</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Nome *</Label><Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></div>
                <div><Label>Descrição</Label><Input value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} /></div>
                <div><Label>Preço</Label><Input type="number" value={form.preco} onChange={e => setForm({ ...form, preco: e.target.value })} /></div>
                <div><Label>Categoria</Label><Input value={form.categoria} onChange={e => setForm({ ...form, categoria: e.target.value })} /></div>
                <Button onClick={handleSave} className="w-full">{editId ? 'Salvar' : 'Criar'}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <div className="relative max-w-xs"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Categoria</TableHead><TableHead>Preço</TableHead><TableHead>Status</TableHead><TableHead className="w-24">Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {filtered.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhum produto</TableCell></TableRow> : filtered.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.nome}</TableCell>
                  <TableCell>{p.categoria || '—'}</TableCell>
                  <TableCell>{fmt(Number(p.preco))}</TableCell>
                  <TableCell><Badge variant={p.ativo ? 'default' : 'secondary'}>{p.ativo ? 'Ativo' : 'Inativo'}</Badge></TableCell>
                  <TableCell><div className="flex gap-1"><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(p)}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(p.id)}><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      </div>
    </SistemaFiveLayout>
  );
}
