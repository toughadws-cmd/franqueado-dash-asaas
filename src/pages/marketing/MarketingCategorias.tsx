import { MarketingLayout } from '@/components/layout/MarketingLayout';
import { MktCategoriasManager } from '@/components/marketing/MktCategoriasManager';
import { useMarketingCategorias } from '@/hooks/useMarketingTemplates';

export default function MarketingCategorias() {
  const { categorias, loading, addCategoria, deleteCategoria } = useMarketingCategorias();

  return (
    <MarketingLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Categorias de Templates</h1>
          <p className="text-sm text-muted-foreground">Organize seus templates por categorias</p>
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : (
          <MktCategoriasManager
            categorias={categorias}
            onAdd={addCategoria}
            onDelete={deleteCategoria}
          />
        )}
      </div>
    </MarketingLayout>
  );
}
