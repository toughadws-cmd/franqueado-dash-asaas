import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface SfCategoriasManagerProps {
  categorias: any[];
  empresaId: string;
  onRefresh: () => void;
}

export function SfCategoriasManager({ categorias, empresaId, onRefresh }: SfCategoriasManagerProps) {
  const { toast } = useToast();
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState('receita');

  const handleAdd = async () => {
    if (!nome.trim()) return;
    await supabase.from('sf_categorias').insert({ empresa_id: empresaId, nome: nome.trim(), tipo });
    toast({ title: 'Categoria criada' });
    setNome('');
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('sf_categorias').delete().eq('id', id);
    toast({ title: 'Categoria removida' });
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 items-end">
        <Input placeholder="Nome da categoria" value={nome} onChange={e => setNome(e.target.value)} className="flex-1" />
        <Select value={tipo} onValueChange={setTipo}>
          <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="receita">Receita</SelectItem>
            <SelectItem value="despesa">Despesa</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" onClick={handleAdd}><Plus className="h-4 w-4 mr-1" /> Adicionar</Button>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead className="w-16">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {categorias.length === 0 ? (
            <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-8">Nenhuma categoria</TableCell></TableRow>
          ) : categorias.map(c => (
            <TableRow key={c.id}>
              <TableCell className="font-medium">{c.nome}</TableCell>
              <TableCell>
                <Badge variant="secondary" className={c.tipo === 'receita' ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0' : 'bg-red-500/20 text-red-700 dark:text-red-400 border-0'}>
                  {c.tipo === 'receita' ? 'Receita' : 'Despesa'}
                </Badge>
              </TableCell>
              <TableCell>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(c.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
