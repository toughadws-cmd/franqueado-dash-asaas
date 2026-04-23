import { useState } from 'react';
import { MktCategoria } from '@/hooks/useMarketingTemplates';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Trash2, Tags } from 'lucide-react';

interface MktCategoriasManagerProps {
  categorias: MktCategoria[];
  onAdd: (nome: string) => Promise<boolean | undefined>;
  onDelete: (id: string) => Promise<boolean | undefined>;
}

export function MktCategoriasManager({ categorias, onAdd, onDelete }: MktCategoriasManagerProps) {
  const [nome, setNome] = useState('');
  const [adding, setAdding] = useState(false);

  const handleAdd = async () => {
    if (!nome.trim()) return;
    setAdding(true);
    await onAdd(nome.trim());
    setNome('');
    setAdding(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-3">
        <Input
          value={nome}
          onChange={e => setNome(e.target.value)}
          placeholder="Nova categoria..."
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
        />
        <Button onClick={handleAdd} disabled={adding || !nome.trim()}>
          <Plus className="h-4 w-4 mr-1" /> Adicionar
        </Button>
      </div>
      {categorias.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-muted-foreground">
          <Tags className="h-10 w-10 mb-3 opacity-40" />
          <p>Nenhuma categoria cadastrada.</p>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {categorias.map(c => (
            <Card key={c.id}>
              <CardContent className="flex items-center justify-between p-4">
                <span className="font-medium">{c.nome}</span>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => onDelete(c.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
