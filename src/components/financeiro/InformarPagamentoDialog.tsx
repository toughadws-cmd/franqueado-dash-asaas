import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { format } from 'date-fns';
import { useEscolaConfigJuros } from '@/hooks/useEscolaConfigJuros';
import { calcularJurosAtraso } from '@/lib/jurosCalc';
import { Sparkles } from 'lucide-react';

interface InformarPagamentoDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  lancamento: any;
  tipo: 'receita' | 'despesa';
  onConfirm: (data: { valor: number; forma_pagamento: string; observacoes?: string; data_pagamento?: string; juros?: number }) => void;
  isPending?: boolean;
}

export function InformarPagamentoDialog({
  open, onOpenChange, lancamento, tipo, onConfirm, isPending,
}: InformarPagamentoDialogProps) {
  const saldoPendente = lancamento ? Number(lancamento.valor) - Number(lancamento.valor_pago || 0) : 0;
  const { getConfig } = useEscolaConfigJuros();
  const config = tipo === 'receita' ? getConfig(lancamento?.escola_id) : null;

  const calcAtraso = useMemo(() => {
    if (!lancamento || tipo !== 'receita') return null;
    return calcularJurosAtraso(saldoPendente, lancamento.data_vencimento, config);
  }, [lancamento, tipo, config, saldoPendente]);

  const acrescimoAuto = (calcAtraso?.multa || 0) + (calcAtraso?.juros || 0);

  const [valor, setValor] = useState('');
  const [formaPagamento, setFormaPagamento] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [dataPagamento, setDataPagamento] = useState('');
  const [juros, setJuros] = useState('0');
  const [desconto, setDesconto] = useState('0');

  // Sincronizar valores quando o diálogo abrir / lançamento mudar
  useEffect(() => {
    if (open && lancamento) {
      setValor(saldoPendente.toFixed(2));
      setFormaPagamento('');
      setObservacoes('');
      setDataPagamento(format(new Date(), 'yyyy-MM-dd'));
      setJuros(acrescimoAuto > 0 ? acrescimoAuto.toFixed(2) : '0');
      setDesconto('0');
    }
  }, [open, lancamento?.id, acrescimoAuto, saldoPendente]);

  const valorEfetivo = parseFloat(valor || '0') - parseFloat(desconto || '0') + parseFloat(juros || '0');

  const handleConfirm = () => {
    const v = parseFloat(valor);
    if (!v || v <= 0 || !formaPagamento) return;
    const obs = [
      observacoes,
      parseFloat(juros) > 0 ? `Juros/Multa: R$ ${parseFloat(juros).toFixed(2)}` : '',
      parseFloat(desconto) > 0 ? `Desconto: R$ ${parseFloat(desconto).toFixed(2)}` : '',
    ].filter(Boolean).join(' | ');
    onConfirm({
      valor: valorEfetivo,
      forma_pagamento: formaPagamento,
      observacoes: obs || undefined,
      data_pagamento: dataPagamento || undefined,
      juros: parseFloat(juros) || undefined,
    });
  };

  const fmtCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {tipo === 'receita' ? 'Informar Recebimento' : 'Informar Pagamento'}
          </DialogTitle>
        </DialogHeader>

        {lancamento && (
          <div className="space-y-4">
            <div className="rounded-lg bg-muted/50 p-3 space-y-1 text-sm">
              {tipo === 'receita' && lancamento.tipo === 'material' && (
                <div className="flex justify-between border-b pb-1 mb-1">
                  <span className="text-muted-foreground">Livro</span>
                  <span className="font-medium">{lancamento.ped_livros?.nome || 'Livro não vinculado'}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Valor total</span>
                <span className="font-medium">{fmtCurrency(Number(lancamento.valor))}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Já {tipo === 'receita' ? 'recebido' : 'pago'}</span>
                <span className="font-medium">{fmtCurrency(Number(lancamento.valor_pago || 0))}</span>
              </div>
              <div className="flex justify-between border-t pt-1">
                <span className="text-muted-foreground font-medium">Saldo pendente</span>
                <span className="font-bold text-primary">{fmtCurrency(saldoPendente)}</span>
              </div>
            </div>

            {calcAtraso && acrescimoAuto > 0 && (
              <div className="rounded-lg bg-muted border border-border p-2 text-xs flex items-start gap-2">
                <Sparkles className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                <span className="text-foreground">
                  Calculado automaticamente: <strong>{calcAtraso.diasAtraso} dias</strong> de atraso · multa{' '}
                  <strong>{fmtCurrency(calcAtraso.multa)}</strong> · juros{' '}
                  <strong>{fmtCurrency(calcAtraso.juros)}</strong> (você pode editar)
                </span>
              </div>
            )}

            <div className="space-y-2">
              <Label>Valor</Label>
              <Input
                type="number"
                step="0.01"
                value={valor}
                onChange={e => setValor(e.target.value)}
                placeholder="0,00"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Juros/Multa (R$)</Label>
                <Input type="number" step="0.01" value={juros} onChange={e => setJuros(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Desconto (R$)</Label>
                <Input type="number" step="0.01" value={desconto} onChange={e => setDesconto(e.target.value)} />
              </div>
            </div>

            {(parseFloat(juros) > 0 || parseFloat(desconto) > 0) && (
              <div className="rounded-lg bg-primary/5 border border-primary/20 p-2 text-sm text-center">
                Valor efetivo: <span className="font-bold">{fmtCurrency(valorEfetivo)}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label>Data de {tipo === 'receita' ? 'recebimento' : 'pagamento'}</Label>
              <Input
                type="date"
                value={dataPagamento}
                onChange={e => setDataPagamento(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Forma de pagamento</Label>
              <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dinheiro">Dinheiro</SelectItem>
                  <SelectItem value="pix">PIX</SelectItem>
                  <SelectItem value="cartao_credito">Cartão de Crédito</SelectItem>
                  <SelectItem value="cartao_debito">Cartão de Débito</SelectItem>
                  <SelectItem value="boleto">Boleto</SelectItem>
                  <SelectItem value="transferencia">Transferência</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Observações (opcional)</Label>
              <Textarea
                value={observacoes}
                onChange={e => setObservacoes(e.target.value)}
                placeholder="Observações sobre o pagamento..."
                rows={2}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleConfirm} disabled={isPending || !formaPagamento || !valor}>
            {isPending ? 'Salvando...' : 'Confirmar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
