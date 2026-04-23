import { MktTemplate } from '@/hooks/useMarketingTemplates';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Edit, Eye, Trash2, Image } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

interface MktTemplateGridProps {
  templates: MktTemplate[];
  onEdit?: (t: MktTemplate) => void;
  onUse?: (t: MktTemplate) => void;
  onDelete?: (t: MktTemplate) => void;
  filterCategoria?: string;
  filterFormato?: string;
}

const formatoBadgeColor: Record<string, string> = {
  flyer: 'bg-blue-500/10 text-blue-600',
  panfleto: 'bg-green-500/10 text-green-600',
  post: 'bg-purple-500/10 text-purple-600',
  banner: 'bg-orange-500/10 text-orange-600',
};

export function MktTemplateGrid({ templates, onEdit, onUse, onDelete, filterCategoria, filterFormato }: MktTemplateGridProps) {
  const { isAdmin } = useAuth();

  let filtered = templates;
  if (filterCategoria) filtered = filtered.filter(t => t.categoria === filterCategoria);
  if (filterFormato) filtered = filtered.filter(t => t.formato === filterFormato);

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Image className="h-12 w-12 mb-4 opacity-40" />
        <p className="text-lg font-medium">Nenhum template encontrado</p>
        <p className="text-sm">Crie seu primeiro template para começar.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {filtered.map((t) => (
        <Card key={t.id} className="group overflow-hidden hover:shadow-lg transition-shadow cursor-pointer">
          <div className="relative aspect-[4/3] bg-muted overflow-hidden">
            {t.imagem_base_url ? (
              <img src={t.imagem_base_url} alt={t.titulo} className="w-full h-full object-cover" />
            ) : (
              <div className="flex items-center justify-center h-full">
                <Image className="h-10 w-10 text-muted-foreground/30" />
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
              {isAdmin && onEdit && (
                <Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); onEdit(t); }}>
                  <Edit className="h-4 w-4 mr-1" /> Editar
                </Button>
              )}
              {onUse && (
                <Button size="sm" onClick={(e) => { e.stopPropagation(); onUse(t); }}>
                  <Eye className="h-4 w-4 mr-1" /> Usar
                </Button>
              )}
            </div>
          </div>
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-semibold text-sm truncate">{t.titulo}</h3>
                {t.descricao && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{t.descricao}</p>}
              </div>
              {isAdmin && onDelete && (
                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); onDelete(t); }}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2 mt-3">
              <Badge variant="outline" className={formatoBadgeColor[t.formato] || ''}>
                {t.formato}
              </Badge>
              {t.categoria && <Badge variant="secondary" className="text-xs">{t.categoria}</Badge>}
              {isAdmin && (
                <Badge variant={t.status === 'publicado' ? 'default' : 'outline'} className="text-xs ml-auto">
                  {t.status}
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
