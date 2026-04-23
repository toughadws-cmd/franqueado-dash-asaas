import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MarketingLayout } from '@/components/layout/MarketingLayout';
import { MktTemplateGrid } from '@/components/marketing/MktTemplateGrid';
import { useMarketingTemplates, useMarketingCategorias, MktTemplate } from '@/hooks/useMarketingTemplates';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

export default function MarketingBiblioteca() {
  const navigate = useNavigate();
  const { isAdmin, loading: authLoading } = useAuth();
  const { templates, loading, deleteTemplate } = useMarketingTemplates();
  const { categorias } = useMarketingCategorias();
  const [search, setSearch] = useState('');
  const [filterCategoria, setFilterCategoria] = useState('');
  const [filterFormato, setFilterFormato] = useState('');

  if (!authLoading && !isAdmin) {
    navigate('/', { replace: true });
    return null;
  }

  const filtered = templates.filter(t =>
    (!search || t.titulo.toLowerCase().includes(search.toLowerCase())) &&
    (!filterCategoria || t.categoria === filterCategoria) &&
    (!filterFormato || t.formato === filterFormato)
  );

  const handleDelete = async (t: MktTemplate) => {
    if (!confirm(`Excluir template "${t.titulo}"?`)) return;
    await deleteTemplate(t.id);
    toast({ title: 'Template excluído' });
  };

  return (
    <MarketingLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Biblioteca de Templates</h1>
            <p className="text-sm text-muted-foreground">Escolha um template para criar sua peça gráfica</p>
          </div>
          {isAdmin && (
            <Button onClick={() => navigate('/marketing/templates/novo')}>
              <Plus className="h-4 w-4 mr-2" /> Novo Template
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar templates..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={filterFormato} onValueChange={v => setFilterFormato(v === 'all' ? '' : v)}>
            <SelectTrigger className="w-[150px]"><SelectValue placeholder="Formato" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="flyer">Flyer</SelectItem>
              <SelectItem value="panfleto">Panfleto</SelectItem>
              <SelectItem value="post">Post</SelectItem>
              <SelectItem value="banner">Banner</SelectItem>
            </SelectContent>
          </Select>
          {categorias.length > 0 && (
            <Select value={filterCategoria} onValueChange={v => setFilterCategoria(v === 'all' ? '' : v)}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Categoria" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {categorias.map(c => <SelectItem key={c.id} value={c.nome}>{c.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : (
          <MktTemplateGrid
            templates={filtered}
            onEdit={t => navigate(`/marketing/templates/${t.id}/editar`)}
            onUse={t => navigate(`/marketing/editor/${t.id}`)}
            onDelete={handleDelete}
          />
        )}
      </div>
    </MarketingLayout>
  );
}
