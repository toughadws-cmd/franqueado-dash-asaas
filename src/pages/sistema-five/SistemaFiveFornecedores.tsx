import { useEffect, useState } from "react";
import { SistemaFiveLayout } from "@/components/layout/SistemaFiveLayout";
import { useSistemaFive } from "@/contexts/SistemaFiveContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SistemaFiveFornecedores() {
  const { empresaSelecionada } = useSistemaFive();
  const { toast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ nome: '', documento: '', email: '', telefone: '' });

  const fetch = async () => {
    if (!empresaSelecionada) return;
    const { data } = await supabase.from('sf_fornecedores').select('*').eq('empresa_id', empresaSelecionada.id).order('nome');
    setItems(data || []);
  };

  useEffect(() => { fetch(); }, [empresaSelecionada]);
  const resetForm = () => { setForm({ nome: '', documento: '', email: '', telefone: '' }); setEditId(null); };

  const handleSave = async () => {
    if (!form.nome.trim() || !empresaSelecionada) return;
    if (editId) {
      await supabase.from('sf_fornecedores').update(form).eq('id', editId);
      toast({ title: "Fornecedor atualizado" });
    } else {
      await supabase.from('sf_fornecedores').insert({ ...form, empresa_id: empresaSelecionada.id });
      toast({ title: "Fornecedor criado" });
    }
    resetForm(); setOpen(false); fetch();
  };

  const handleEdit = (c: any) => {
    setForm({ nome: c.nome, documento: c.documento || '', email: c.email || '', telefone: c.telefone || '' });
    setEditId(c.id); setOpen(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('sf_fornecedores').delete().eq('id', id);
    toast({ title: "Fornecedor excluído" }); fetch();
  };

  const filtered = items.filter(c => c.nome.toLowerCase().includes(search.toLowerCase()));

  if (!empresaSelecionada) return <SistemaFiveLayout><p className="text-muted-foreground">Selecione uma empresa.</p></SistemaFiveLayout>;

  return (
    <SistemaFiveLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">Fornecedores</h2>
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm(); }}>
            <DialogTrigger asChild><Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo Fornecedor</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editId ? 'Editar' : 'Novo'} Fornecedor</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Nome *</Label><Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></div>
                <div><Label>CPF/CNPJ</Label><Input value={form.documento} onChange={e => setForm({ ...form, documento: e.target.value })} /></div>
                <div><Label>Email</Label><Input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
                <div><Label>Telefone</Label><Input value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} /></div>
                <Button onClick={handleSave} className="w-full">{editId ? 'Salvar' : 'Criar'}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <div className="relative max-w-xs"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>CPF/CNPJ</TableHead><TableHead>Email</TableHead><TableHead>Telefone</TableHead><TableHead className="w-24">Ações</TableHead></TableRow></TableHeader>
            <TableBody>
              {filtered.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhum fornecedor</TableCell></TableRow> : filtered.map(c => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.nome}</TableCell><TableCell>{c.documento || '—'}</TableCell><TableCell>{c.email || '—'}</TableCell><TableCell>{c.telefone || '—'}</TableCell>
                  <TableCell><div className="flex gap-1"><Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(c)}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(c.id)}><Trash2 className="h-3.5 w-3.5" /></Button></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      </div>
    </SistemaFiveLayout>
  );
}
