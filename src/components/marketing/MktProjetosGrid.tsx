import { MktProjeto } from '@/hooks/useMarketingTemplates';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit, Trash2, FolderOpen, Image } from 'lucide-react';
import { format } from 'date-fns';

interface MktProjetosGridProps {
  projetos: MktProjeto[];
  onEdit: (p: MktProjeto) => void;
  onDelete: (p: MktProjeto) => void;
}

export function MktProjetosGrid({ projetos, onEdit, onDelete }: MktProjetosGridProps) {
  if (projetos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <FolderOpen className="h-12 w-12 mb-4 opacity-40" />
        <p className="text-lg font-medium">Nenhum projeto salvo</p>
        <p className="text-sm">Abra um template e comece a editar para salvar seu primeiro projeto.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {projetos.map((p) => (
        <Card key={p.id} className="group overflow-hidden hover:shadow-lg transition-shadow">
          <div className="relative aspect-[4/3] bg-muted overflow-hidden">
            {p.thumbnail_url ? (
              <img src={p.thumbnail_url} alt={p.titulo} className="w-full h-full object-cover" />
            ) : (
              <div className="flex items-center justify-center h-full">
                <Image className="h-10 w-10 text-muted-foreground/30" />
              </div>
            )}
          </div>
          <CardContent className="p-4">
            <h3 className="font-semibold text-sm truncate">{p.titulo}</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Atualizado em {format(new Date(p.updated_at), 'dd/MM/yyyy HH:mm')}
            </p>
            <div className="flex gap-2 mt-3">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => onEdit(p)}>
                <Edit className="h-3.5 w-3.5 mr-1" /> Editar
              </Button>
              <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive" onClick={() => onDelete(p)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
