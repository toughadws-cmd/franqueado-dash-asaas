import { useState } from "react";
import { SistemaFiveLayout } from "@/components/layout/SistemaFiveLayout";
import { useSistemaFive } from "@/contexts/SistemaFiveContext";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SistemaFiveEmpresas() {
  const { empresas, refreshEmpresas } = useSistemaFive();
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ nome: '', cnpj: '', email: '', telefone: '', endereco: '' });

  const resetForm = () => { setForm({ nome: '', cnpj: '', email: '', telefone: '', endereco: '' }); setEditId(null); };

  const handleSave = async () => {
    if (!form.nome.trim()) return;
    if (editId) {
      await supabase.from('sf_empresas').update({ ...form }).eq('id', editId);
      toast({ title: "Empresa atualizada" });
    } else {
      await supabase.from('sf_empresas').insert({ ...form, created_by: user!.id });
      toast({ title: "Empresa criada" });
    }
    resetForm();
    setOpen(false);
    refreshEmpresas();
  };

  const handleEdit = (e: any) => {
    setForm({ nome: e.nome, cnpj: e.cnpj || '', email: e.email || '', telefone: e.telefone || '', endereco: e.endereco || '' });
    setEditId(e.id);
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('sf_empresas').delete().eq('id', id);
    toast({ title: "Empresa excluída" });
    refreshEmpresas();
  };

  return (
    <SistemaFiveLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-foreground">Empresas</h2>
          <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm(); }}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nova Empresa</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editId ? 'Editar' : 'Nova'} Empresa</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div><Label>Nome *</Label><Input value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} /></div>
                <div><Label>CNPJ</Label><Input value={form.cnpj} onChange={e => setForm({ ...form, cnpj: e.target.value })} /></div>
                <div><Label>Email</Label><Input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
                <div><Label>Telefone</Label><Input value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} /></div>
                <div><Label>Endereço</Label><Input value={form.endereco} onChange={e => setForm({ ...form, endereco: e.target.value })} /></div>
                <Button onClick={handleSave} className="w-full">{editId ? 'Salvar' : 'Criar'}</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>CNPJ</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead className="w-24">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {empresas.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhuma empresa cadastrada</TableCell></TableRow>
                ) : empresas.map(e => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.nome}</TableCell>
                    <TableCell>{e.cnpj || '—'}</TableCell>
                    <TableCell>{e.email || '—'}</TableCell>
                    <TableCell>{e.telefone || '—'}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(e)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(e.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </SistemaFiveLayout>
  );
}
