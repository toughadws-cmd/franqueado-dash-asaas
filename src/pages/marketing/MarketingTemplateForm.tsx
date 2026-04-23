import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MarketingLayout } from '@/components/layout/MarketingLayout';
import { MktEditorCanvas } from '@/components/marketing/MktEditorCanvas';
import { MktCampoEditor } from '@/components/marketing/MktCampoEditor';
import { useMarketingTemplates, useTemplateCampos, MktTemplate } from '@/hooks/useMarketingTemplates';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { ArrowLeft, Save, Upload, Eye, EyeOff } from 'lucide-react';
import { useMarketingCategorias } from '@/hooks/useMarketingTemplates';

export default function MarketingTemplateForm() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { templates, createTemplate, updateTemplate } = useMarketingTemplates();
  const { campos, addCampo, updateCampo, deleteCampo } = useTemplateCampos(id);
  const { categorias } = useMarketingCategorias();

  const isEditing = !!id;
  const existing = templates.find(t => t.id === id);

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [categoria, setCategoria] = useState('');
  const [formato, setFormato] = useState('flyer');
  const [campanha, setCampanha] = useState('');
  const [imagemBaseUrl, setImagemBaseUrl] = useState<string | null>(null);
  const [largura, setLargura] = useState(800);
  const [altura, setAltura] = useState(600);
  const [status, setStatus] = useState('rascunho');
  const [selectedCampoId, setSelectedCampoId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing) {
      setTitulo(existing.titulo);
      setDescricao(existing.descricao || '');
      setCategoria(existing.categoria || '');
      setFormato(existing.formato);
      setCampanha(existing.campanha || '');
      setImagemBaseUrl(existing.imagem_base_url);
      setLargura(existing.largura);
      setAltura(existing.altura);
      setStatus(existing.status);
    }
  }, [existing]);

  const handleUploadBase = async (file: File) => {
    setUploading(true);
    const ext = file.name.split('.').pop();
    const path = `bases/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('marketing').upload(path, file);
    if (error) {
      toast({ title: 'Erro no upload', description: error.message, variant: 'destructive' });
      setUploading(false);
      return;
    }
    const { data: urlData } = supabase.storage.from('marketing').getPublicUrl(path);
    setImagemBaseUrl(urlData.publicUrl);

    // auto-detect dimensions
    const img = new Image();
    img.onload = () => {
      setLargura(img.naturalWidth);
      setAltura(img.naturalHeight);
    };
    img.src = urlData.publicUrl;
    setUploading(false);
  };

  const handleSave = async () => {
    if (!titulo.trim()) { toast({ title: 'Informe o título', variant: 'destructive' }); return; }
    setSaving(true);
    const data: Partial<MktTemplate> = {
      titulo, descricao, categoria, formato, campanha,
      imagem_base_url: imagemBaseUrl, largura, altura, status,
    };
    if (isEditing && id) {
      await updateTemplate(id, data);
      toast({ title: 'Template atualizado!' });
    } else {
      const result = await createTemplate(data);
      if (result) {
        toast({ title: 'Template criado!' });
        navigate(`/marketing/templates/${(result as any).id}/editar`, { replace: true });
      }
    }
    setSaving(false);
  };

  const canvasScale = Math.min(1, 600 / largura);

  return (
    <MarketingLayout>
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/marketing')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-xl font-bold">{isEditing ? 'Editar Template' : 'Novo Template'}</h1>
          <div className="flex-1" />
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-2" /> {saving ? 'Salvando...' : 'Salvar'}
          </Button>
        </div>

        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
          {/* Canvas area */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Imagem base</CardTitle>
              </CardHeader>
              <CardContent>
                {!imagemBaseUrl ? (
                  <label className="flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-8 cursor-pointer hover:border-primary transition-colors">
                    <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                    <span className="text-sm text-muted-foreground">{uploading ? 'Enviando...' : 'Clique para enviar a imagem base'}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleUploadBase(e.target.files[0])} />
                  </label>
                ) : (
                  <div className="space-y-3">
                    <MktEditorCanvas
                      imagemBaseUrl={imagemBaseUrl}
                      largura={largura}
                      altura={altura}
                      campos={campos}
                      valores={{}}
                      selectedCampoId={selectedCampoId}
                      onSelectCampo={setSelectedCampoId}
                      scale={canvasScale}
                    />
                    <div className="flex gap-2">
                      <label className="cursor-pointer">
                        <Button variant="outline" size="sm" asChild><span><Upload className="h-3.5 w-3.5 mr-1" /> Trocar imagem</span></Button>
                        <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && handleUploadBase(e.target.files[0])} />
                      </label>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Detalhes</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs">Título</Label>
                  <Input value={titulo} onChange={e => setTitulo(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">Descrição</Label>
                  <Textarea value={descricao} onChange={e => setDescricao(e.target.value)} rows={2} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">Formato</Label>
                    <Select value={formato} onValueChange={setFormato}>
                      <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="flyer">Flyer</SelectItem>
                        <SelectItem value="panfleto">Panfleto</SelectItem>
                        <SelectItem value="post">Post</SelectItem>
                        <SelectItem value="banner">Banner</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">Status</Label>
                    <Select value={status} onValueChange={setStatus}>
                      <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="rascunho">Rascunho</SelectItem>
                        <SelectItem value="publicado">Publicado</SelectItem>
                        <SelectItem value="arquivado">Arquivado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <Label className="text-xs">Categoria</Label>
                  <Select value={categoria} onValueChange={setCategoria}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {categorias.map(c => <SelectItem key={c.id} value={c.nome}>{c.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Campanha</Label>
                  <Input value={campanha} onChange={e => setCampanha(e.target.value)} className="h-8 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs">Largura (px)</Label>
                    <Input type="number" value={largura} onChange={e => setLargura(+e.target.value)} className="h-8 text-sm" />
                  </div>
                  <div>
                    <Label className="text-xs">Altura (px)</Label>
                    <Input type="number" value={altura} onChange={e => setAltura(+e.target.value)} className="h-8 text-sm" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {isEditing && (
              <MktCampoEditor
                campos={campos}
                templateId={id!}
                onAdd={addCampo}
                onUpdate={updateCampo}
                onDelete={deleteCampo}
                selectedCampoId={selectedCampoId}
                onSelectCampo={setSelectedCampoId}
              />
            )}
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}
