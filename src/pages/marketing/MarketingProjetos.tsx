import { useNavigate } from 'react-router-dom';
import { MarketingLayout } from '@/components/layout/MarketingLayout';
import { MktProjetosGrid } from '@/components/marketing/MktProjetosGrid';
import { useMarketingProjetos, MktProjeto } from '@/hooks/useMarketingTemplates';
import { toast } from '@/hooks/use-toast';

export default function MarketingProjetos() {
  const navigate = useNavigate();
  const { projetos, loading, deleteProjeto } = useMarketingProjetos();

  const handleDelete = async (p: MktProjeto) => {
    if (!confirm(`Excluir projeto "${p.titulo}"?`)) return;
    await deleteProjeto(p.id);
    toast({ title: 'Projeto excluído' });
  };

  return (
    <MarketingLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Meus Projetos</h1>
          <p className="text-sm text-muted-foreground">Peças gráficas que você criou a partir dos templates</p>
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : (
          <MktProjetosGrid
            projetos={projetos}
            onEdit={p => navigate(`/marketing/editor/${p.template_id}`)}
            onDelete={handleDelete}
          />
        )}
      </div>
    </MarketingLayout>
  );
}
