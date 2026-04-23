import { forwardRef } from 'react';
import { MktTemplateCampo } from '@/hooks/useMarketingTemplates';

interface MktEditorCanvasProps {
  imagemBaseUrl: string | null;
  largura: number;
  altura: number;
  campos: MktTemplateCampo[];
  valores: Record<string, string>;
  selectedCampoId?: string | null;
  onSelectCampo?: (id: string | null) => void;
  scale?: number;
}

export const MktEditorCanvas = forwardRef<HTMLDivElement, MktEditorCanvasProps>(
  ({ imagemBaseUrl, largura, altura, campos, valores, selectedCampoId, onSelectCampo, scale = 1 }, ref) => {

    const renderCampoContent = (campo: MktTemplateCampo) => {
      const value = valores[campo.id] || campo.valor_padrao || '';
      if (campo.tipo === 'imagem' || campo.tipo === 'logo') {
        return value ? (
          <img src={value} alt={campo.label} className="w-full h-full object-contain" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted/50 border border-dashed border-muted-foreground/30 rounded text-xs text-muted-foreground">
            {campo.label}
          </div>
        );
      }
      return (
        <span
          style={{
            fontFamily: campo.fonte || 'Inter',
            fontSize: `${campo.tamanho_fonte || 16}px`,
            color: campo.cor || '#000000',
            textAlign: (campo.alinhamento || 'left') as any,
            display: 'block',
            width: '100%',
            wordBreak: 'break-word',
            lineHeight: 1.3,
          }}
        >
          {value || campo.placeholder || campo.label}
        </span>
      );
    };

    return (
      <div className="flex items-center justify-center p-4">
        <div
          ref={ref}
          className="relative bg-white shadow-lg"
          style={{
            width: largura * scale,
            height: altura * scale,
            overflow: 'hidden',
          }}
        >
          {imagemBaseUrl && (
            <img
              src={imagemBaseUrl}
              alt="Template base"
              className="absolute inset-0 w-full h-full object-cover"
              crossOrigin="anonymous"
            />
          )}
          {campos.map((campo) => (
            <div
              key={campo.id}
              className={`absolute cursor-pointer transition-all ${
                selectedCampoId === campo.id ? 'ring-2 ring-primary ring-offset-1' : 'hover:ring-1 hover:ring-primary/50'
              }`}
              style={{
                left: campo.pos_x * scale,
                top: campo.pos_y * scale,
                width: campo.largura * scale,
                height: campo.altura * scale,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
              }}
              onClick={() => onSelectCampo?.(campo.id)}
            >
              {/* Undo the parent scale to render at natural size */}
              <div style={{ transform: `scale(${1/scale})`, transformOrigin: 'top left', width: campo.largura, height: campo.altura }}>
                {renderCampoContent(campo)}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
);

MktEditorCanvas.displayName = 'MktEditorCanvas';
