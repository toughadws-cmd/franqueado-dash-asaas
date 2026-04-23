import { useState } from 'react';
import { MktTemplateCampo } from '@/hooks/useMarketingTemplates';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface MktCampoEditorProps {
  campos: MktTemplateCampo[];
  templateId: string;
  onAdd: (campo: Partial<MktTemplateCampo>) => Promise<any>;
  onUpdate: (id: string, data: Partial<MktTemplateCampo>) => Promise<boolean | undefined>;
  onDelete: (id: string) => Promise<boolean | undefined>;
  selectedCampoId?: string | null;
  onSelectCampo?: (id: string | null) => void;
}

const tipoOptions = [
  { value: 'texto_curto', label: 'Texto curto' },
  { value: 'texto_longo', label: 'Texto longo' },
  { value: 'data', label: 'Data' },
  { value: 'telefone', label: 'Telefone' },
  { value: 'endereco', label: 'Endereço' },
  { value: 'cta', label: 'CTA' },
  { value: 'imagem', label: 'Imagem' },
  { value: 'logo', label: 'Logo' },
];

export function MktCampoEditor({ campos, templateId, onAdd, onUpdate, onDelete, selectedCampoId, onSelectCampo }: MktCampoEditorProps) {
  const [adding, setAdding] = useState(false);

  const handleAddCampo = async () => {
    setAdding(true);
    await onAdd({
      template_id: templateId,
      tipo: 'texto_curto',
      label: `Campo ${campos.length + 1}`,
      pos_x: 50,
      pos_y: 50 + campos.length * 60,
      largura: 200,
      altura: 40,
      ordem: campos.length,
    });
    setAdding(false);
  };

  const selected = campos.find(c => c.id === selectedCampoId);

  return (
    <ScrollArea className="h-[calc(100vh-12rem)]">
      <div className="space-y-4 p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Campos do template</h3>
          <Button size="sm" variant="outline" onClick={handleAddCampo} disabled={adding}>
            <Plus className="h-4 w-4 mr-1" /> Adicionar
          </Button>
        </div>

        {/* Campo list */}
        <div className="space-y-1">
          {campos.map(c => (
            <div
              key={c.id}
              className={`flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer text-sm transition-colors ${
                selectedCampoId === c.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted'
              }`}
              onClick={() => onSelectCampo?.(c.id)}
            >
              <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="flex-1 truncate">{c.label}</span>
              <span className="text-xs text-muted-foreground">{c.tipo}</span>
            </div>
          ))}
        </div>

        {/* Selected campo properties */}
        {selected && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Propriedades: {selected.label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Label</Label>
                  <Input
                    value={selected.label}
                    onChange={e => onUpdate(selected.id, { label: e.target.value })}
                    className="h-8 text-sm"
                  />
                </div>
                <div>
                  <Label className="text-xs">Tipo</Label>
                  <Select value={selected.tipo} onValueChange={v => onUpdate(selected.id, { tipo: v })}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {tipoOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <Label className="text-xs">X</Label>
                  <Input type="number" value={selected.pos_x} onChange={e => onUpdate(selected.id, { pos_x: +e.target.value })} className="h-8 text-sm" />
                </div>
                <div>
                  <Label className="text-xs">Y</Label>
                  <Input type="number" value={selected.pos_y} onChange={e => onUpdate(selected.id, { pos_y: +e.target.value })} className="h-8 text-sm" />
                </div>
                <div>
                  <Label className="text-xs">Larg.</Label>
                  <Input type="number" value={selected.largura} onChange={e => onUpdate(selected.id, { largura: +e.target.value })} className="h-8 text-sm" />
                </div>
                <div>
                  <Label className="text-xs">Alt.</Label>
                  <Input type="number" value={selected.altura} onChange={e => onUpdate(selected.id, { altura: +e.target.value })} className="h-8 text-sm" />
                </div>
              </div>

              {selected.tipo !== 'imagem' && selected.tipo !== 'logo' && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label className="text-xs">Fonte</Label>
                      <Input value={selected.fonte || ''} onChange={e => onUpdate(selected.id, { fonte: e.target.value })} className="h-8 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs">Tamanho</Label>
                      <Input type="number" value={selected.tamanho_fonte || 16} onChange={e => onUpdate(selected.id, { tamanho_fonte: +e.target.value })} className="h-8 text-sm" />
                    </div>
                    <div>
                      <Label className="text-xs">Cor</Label>
                      <Input type="color" value={selected.cor || '#000000'} onChange={e => onUpdate(selected.id, { cor: e.target.value })} className="h-8 w-full" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Alinhamento</Label>
                      <Select value={selected.alinhamento || 'left'} onValueChange={v => onUpdate(selected.id, { alinhamento: v })}>
                        <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="left">Esquerda</SelectItem>
                          <SelectItem value="center">Centro</SelectItem>
                          <SelectItem value="right">Direita</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Máx. caracteres</Label>
                      <Input type="number" value={selected.max_caracteres || ''} onChange={e => onUpdate(selected.id, { max_caracteres: e.target.value ? +e.target.value : null })} className="h-8 text-sm" />
                    </div>
                  </div>
                </>
              )}

              <div>
                <Label className="text-xs">Valor padrão</Label>
                <Input value={selected.valor_padrao || ''} onChange={e => onUpdate(selected.id, { valor_padrao: e.target.value })} className="h-8 text-sm" />
              </div>

              <div>
                <Label className="text-xs">Placeholder</Label>
                <Input value={selected.placeholder || ''} onChange={e => onUpdate(selected.id, { placeholder: e.target.value })} className="h-8 text-sm" />
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Switch checked={selected.fonte_travada} onCheckedChange={v => onUpdate(selected.id, { fonte_travada: v })} />
                  <Label className="text-xs">Fonte travada</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={selected.cor_travada} onCheckedChange={v => onUpdate(selected.id, { cor_travada: v })} />
                  <Label className="text-xs">Cor travada</Label>
                </div>
              </div>

              <Button variant="destructive" size="sm" className="w-full" onClick={() => onDelete(selected.id)}>
                <Trash2 className="h-4 w-4 mr-1" /> Remover campo
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  );
}
