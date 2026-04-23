import { useState, useEffect } from 'react';
import { Percent, DollarSign, Tag } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Badge } from '@/components/ui/badge';

export type DescontoTipo = 'percentual' | 'valor_fixo' | 'preco_personalizado';

export interface DescontoInfo {
  tipo: DescontoTipo | null;
  valor: number | null;
  precoOriginal: number | null;
  precoFinal: number | null;
}

interface DiscountPopoverProps {
  precoOriginal: number | null;
  desconto: DescontoInfo | undefined;
  onApply: (desconto: DescontoInfo | undefined) => void;
  disabled?: boolean;
}

export function calcularPrecoFinal(
  precoOriginal: number,
  descontoTipo: DescontoTipo | null,
  descontoValor: number | null
): number {
  if (!descontoTipo || descontoValor === null || descontoValor === 0) return precoOriginal;

  switch (descontoTipo) {
    case 'percentual':
      return Math.max(0, precoOriginal * (1 - descontoValor / 100));
    case 'valor_fixo':
      return Math.max(0, precoOriginal - descontoValor);
    case 'preco_personalizado':
      return Math.max(0, descontoValor);
    default:
      return precoOriginal;
  }
}

export function formatarDesconto(desconto: DescontoInfo | undefined): string | null {
  if (!desconto || !desconto.tipo || desconto.valor === null) return null;

  switch (desconto.tipo) {
    case 'percentual':
      return `-${desconto.valor}%`;
    case 'valor_fixo':
      return `-R$ ${desconto.valor.toFixed(2).replace('.', ',')}`;
    case 'preco_personalizado':
      return 'Personalizado';
    default:
      return null;
  }
}

export function DiscountPopover({
  precoOriginal,
  desconto,
  onApply,
  disabled = false,
}: DiscountPopoverProps) {
  const [open, setOpen] = useState(false);
  const [tipo, setTipo] = useState<DescontoTipo | null>(desconto?.tipo || null);
  const [valor, setValor] = useState<string>(desconto?.valor?.toString() || '');

  useEffect(() => {
    if (open) {
      setTipo(desconto?.tipo || null);
      setValor(desconto?.valor?.toString() || '');
    }
  }, [open, desconto]);

  const precoFinalCalc = precoOriginal !== null && tipo && valor
    ? calcularPrecoFinal(precoOriginal, tipo, parseFloat(valor) || 0)
    : precoOriginal;

  const handleApply = () => {
    if (!tipo || !valor || precoOriginal === null) {
      onApply(undefined);
    } else {
      const valorNum = parseFloat(valor) || 0;
      const precoFinal = calcularPrecoFinal(precoOriginal, tipo, valorNum);
      onApply({
        tipo,
        valor: valorNum,
        precoOriginal,
        precoFinal,
      });
    }
    setOpen(false);
  };

  const handleClear = () => {
    setTipo(null);
    setValor('');
    onApply(undefined);
    setOpen(false);
  };

  const isValid = () => {
    if (!tipo || !valor || precoOriginal === null) return false;
    const valorNum = parseFloat(valor);
    if (isNaN(valorNum) || valorNum < 0) return false;
    
    switch (tipo) {
      case 'percentual':
        return valorNum >= 0 && valorNum <= 100;
      case 'valor_fixo':
        return valorNum >= 0 && valorNum <= precoOriginal;
      case 'preco_personalizado':
        return valorNum > 0;
      default:
        return false;
    }
  };

  const hasDiscount = desconto?.tipo && desconto?.valor !== null;

  if (precoOriginal === null) {
    return (
      <Button variant="ghost" size="sm" disabled className="h-7 text-xs">
        Sem preço
      </Button>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={hasDiscount ? 'default' : 'outline'}
          size="sm"
          className={`h-7 text-xs ${hasDiscount ? 'bg-green-600 hover:bg-green-700' : ''}`}
          disabled={disabled}
        >
          {hasDiscount ? (
            <>
              <Tag className="h-3 w-3 mr-1" />
              {formatarDesconto(desconto)}
            </>
          ) : (
            'Desconto'
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72" align="end">
        <div className="grid gap-4">
          <div className="space-y-2">
            <h4 className="font-medium leading-none">Aplicar Desconto</h4>
            <p className="text-sm text-muted-foreground">
              Preço Original: R$ {precoOriginal.toFixed(2).replace('.', ',')}
            </p>
          </div>

          <div className="space-y-3">
            <Label>Tipo de Desconto</Label>
            <RadioGroup
              value={tipo || ''}
              onValueChange={(value) => setTipo(value as DescontoTipo)}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="percentual" id="percentual" />
                <Label htmlFor="percentual" className="flex items-center gap-2 cursor-pointer">
                  <Percent className="h-4 w-4" />
                  Porcentagem (%)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="valor_fixo" id="valor_fixo" />
                <Label htmlFor="valor_fixo" className="flex items-center gap-2 cursor-pointer">
                  <DollarSign className="h-4 w-4" />
                  Valor Fixo (R$)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="preco_personalizado" id="preco_personalizado" />
                <Label htmlFor="preco_personalizado" className="flex items-center gap-2 cursor-pointer">
                  <Tag className="h-4 w-4" />
                  Definir Valor Final
                </Label>
              </div>
            </RadioGroup>
          </div>

          {tipo && (
            <div className="space-y-2">
              <Label htmlFor="valor">
                {tipo === 'percentual' && 'Porcentagem'}
                {tipo === 'valor_fixo' && 'Valor do Desconto'}
                {tipo === 'preco_personalizado' && 'Valor Final'}
              </Label>
              <div className="relative">
                {tipo === 'percentual' && (
                  <Percent className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                )}
                {(tipo === 'valor_fixo' || tipo === 'preco_personalizado') && (
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
                )}
                <Input
                  id="valor"
                  type="number"
                  step="0.01"
                  min="0"
                  max={tipo === 'percentual' ? '100' : undefined}
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  className={tipo === 'percentual' ? 'pl-9' : 'pl-10'}
                  placeholder={tipo === 'percentual' ? '0' : '0,00'}
                />
              </div>
            </div>
          )}

          {tipo && valor && precoFinalCalc !== null && (
            <div className="rounded-lg bg-muted p-3 space-y-1">
              <div className="flex justify-between text-sm">
                <span>Preço Original:</span>
                <span className="line-through text-muted-foreground">
                  R$ {precoOriginal.toFixed(2).replace('.', ',')}
                </span>
              </div>
              <div className="flex justify-between text-sm font-medium">
                <span>Preço Final:</span>
                <span className="text-green-600">
                  R$ {precoFinalCalc.toFixed(2).replace('.', ',')}
                </span>
              </div>
              {tipo !== 'preco_personalizado' && precoFinalCalc < precoOriginal && (
                <div className="flex justify-end">
                  <Badge variant="secondary" className="bg-green-100 text-green-700">
                    -{((1 - precoFinalCalc / precoOriginal) * 100).toFixed(0)}%
                  </Badge>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={handleClear}>
              Limpar
            </Button>
            <Button size="sm" className="flex-1" onClick={handleApply} disabled={!isValid()}>
              Aplicar
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
