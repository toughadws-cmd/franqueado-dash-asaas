import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MarketingLayout } from '@/components/layout/MarketingLayout';
import { MktEditorCanvas } from '@/components/marketing/MktEditorCanvas';
import { MktEditorSidebar } from '@/components/marketing/MktEditorSidebar';
import { MktExportButton } from '@/components/marketing/MktExportButton';
import { useMarketingTemplates, useTemplateCampos, useMarketingProjetos } from '@/hooks/useMarketingTemplates';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Save } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

export default function MarketingEditor() {
  const { templateId } = useParams<{ templateId: string }>();
  const navigate = useNavigate();
  const { user, escolaIds } = useAuth();
  const { templates } = useMarketingTemplates();
  const { campos, loading: camposLoading } = useTemplateCampos(templateId);
  const { saveProjeto } = useMarketingProjetos();

  const template = templates.find(t => t.id === templateId);

  const [valores, setValores] = useState<Record<string, string>>({});
  const [selectedCampoId, setSelectedCampoId] = useState<string | null>(null);
  const [projetoTitulo, setProjetoTitulo] = useState('');
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  // Init default values
  useEffect(() => {
    if (campos.length > 0) {
      const defaults: Record<string, string> = {};
      campos.forEach(c => {
        if (c.valor_padrao) defaults[c.id] = c.valor_padrao;
      });
      setValores(prev => ({ ...defaults, ...prev }));
    }
  }, [campos]);

  useEffect(() => {
    if (template) setProjetoTitulo(`${template.titulo} - Minha versão`);
  }, [template]);

  const handleChange = (campoId: string, valor: string) => {
    setValores(prev => ({ ...prev, [campoId]: valor }));
  };

  const handleSave = async () => {
    if (!projetoTitulo.trim()) { toast({ title: 'Informe o título do projeto', variant: 'destructive' }); return; }
    setSaving(true);
    await saveProjeto({
      template_id: templateId,
      escola_id: escolaIds[0] || null,
      titulo: projetoTitulo,
      dados: valores,
    });
    toast({ title: 'Projeto salvo!' });
    setSaving(false);
  };

  if (!template && !camposLoading) {
    return (
      <MarketingLayout>
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <p className="text-lg font-medium">Template não encontrado</p>
          <Button variant="link" onClick={() => navigate('/marketing')}>Voltar à biblioteca</Button>
        </div>
      </MarketingLayout>
    );
  }

  const canvasScale = template ? Math.min(1, 700 / template.largura) : 1;

  return (
    <MarketingLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="ghost" size="icon" onClick={() => navigate('/marketing')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Input
            value={projetoTitulo}
            onChange={e => setProjetoTitulo(e.target.value)}
            className="max-w-xs h-9"
            placeholder="Nome do projeto"
          />
          <div className="flex-1" />
          <Button variant="outline" onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-2" /> {saving ? 'Salvando...' : 'Salvar'}
          </Button>
          {template && <MktExportButton canvasRef={canvasRef} titulo={projetoTitulo || template.titulo} />}
        </div>

        <div className="grid lg:grid-cols-[1fr_340px] gap-4">
          <div className="bg-muted/30 rounded-lg border overflow-auto min-h-[400px] flex items-center justify-center">
            {template && (
              <MktEditorCanvas
                ref={canvasRef}
                imagemBaseUrl={template.imagem_base_url}
                largura={template.largura}
                altura={template.altura}
                campos={campos}
                valores={valores}
                selectedCampoId={selectedCampoId}
                onSelectCampo={setSelectedCampoId}
                scale={canvasScale}
              />
            )}
          </div>
          <div className="border rounded-lg bg-background">
            <MktEditorSidebar
              campos={campos}
              valores={valores}
              onChange={handleChange}
              selectedCampoId={selectedCampoId}
              onSelectCampo={setSelectedCampoId}
            />
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}
