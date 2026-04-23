import { MktTemplateCampo } from '@/hooks/useMarketingTemplates';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Type, Calendar, Phone, MapPin, MousePointerClick, Image, Stamp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useRef } from 'react';

interface MktEditorSidebarProps {
  campos: MktTemplateCampo[];
  valores: Record<string, string>;
  onChange: (campoId: string, valor: string) => void;
  selectedCampoId?: string | null;
  onSelectCampo?: (id: string) => void;
}

const tipoIcons: Record<string, React.ElementType> = {
  texto_curto: Type,
  texto_longo: Type,
  data: Calendar,
  telefone: Phone,
  endereco: MapPin,
  cta: MousePointerClick,
  imagem: Image,
  logo: Stamp,
};

const tipoLabels: Record<string, string> = {
  texto_curto: 'Texto curto',
  texto_longo: 'Texto longo',
  data: 'Data',
  telefone: 'Telefone',
  endereco: 'Endereço',
  cta: 'CTA',
  imagem: 'Imagem',
  logo: 'Logo',
};

export function MktEditorSidebar({ campos, valores, onChange, selectedCampoId, onSelectCampo }: MktEditorSidebarProps) {
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const handleImageUpload = async (campoId: string, file: File) => {
    const ext = file.name.split('.').pop();
    const path = `campos/${campoId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('marketing').upload(path, file);
    if (error) {
      toast({ title: 'Erro no upload', description: error.message, variant: 'destructive' });
      return;
    }
    const { data: urlData } = supabase.storage.from('marketing').getPublicUrl(path);
    onChange(campoId, urlData.publicUrl);
  };

  const renderInput = (campo: MktTemplateCampo) => {
    const value = valores[campo.id] || '';

    if (campo.tipo === 'imagem' || campo.tipo === 'logo') {
      return (
        <div className="space-y-2">
          {value && <img src={value} alt={campo.label} className="h-16 w-auto rounded border object-contain" />}
          <Input
            type="file"
            accept="image/*"
            ref={el => { fileInputRefs.current[campo.id] = el; }}
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) handleImageUpload(campo.id, file);
            }}
          />
        </div>
      );
    }

    if (campo.tipo === 'texto_longo') {
      return (
        <Textarea
          value={value}
          onChange={e => onChange(campo.id, e.target.value)}
          placeholder={campo.placeholder || campo.label}
          maxLength={campo.max_caracteres || undefined}
          rows={3}
        />
      );
    }

    if (campo.tipo === 'data') {
      return (
        <Input
          type="date"
          value={value}
          onChange={e => onChange(campo.id, e.target.value)}
        />
      );
    }

    return (
      <Input
        type={campo.tipo === 'telefone' ? 'tel' : 'text'}
        value={value}
        onChange={e => onChange(campo.id, e.target.value)}
        placeholder={campo.placeholder || campo.label}
        maxLength={campo.max_caracteres || undefined}
      />
    );
  };

  return (
    <ScrollArea className="h-[calc(100vh-8rem)]">
      <div className="space-y-4 p-4">
        <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">Campos editáveis</h3>
        {campos.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum campo editável neste template.</p>
        )}
        {campos.map((campo) => {
          const Icon = tipoIcons[campo.tipo] || Type;
          return (
            <div
              key={campo.id}
              className={`rounded-lg border p-3 space-y-2 cursor-pointer transition-colors ${
                selectedCampoId === campo.id ? 'border-primary bg-primary/5' : 'hover:border-primary/50'
              }`}
              onClick={() => onSelectCampo?.(campo.id)}
            >
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm font-medium">{campo.label}</Label>
                <Badge variant="outline" className="text-[10px] ml-auto">{tipoLabels[campo.tipo] || campo.tipo}</Badge>
              </div>
              {renderInput(campo)}
              {campo.max_caracteres && (
                <p className="text-[10px] text-muted-foreground">
                  {(valores[campo.id] || '').length}/{campo.max_caracteres}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
}
