import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface BulkPaymentDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  tipo: 'receita' | 'despesa';
  items: any[];
  onConfirm: (data: { forma_pagamento: string; observacoes?: string }) => void;
  isPending?: boolean;
}

export function BulkPaymentDialog({ open, onOpenChange, tipo, items, onConfirm, isPending }: BulkPaymentDialogProps) {
  const [forma, setForma] = useState('');
  const [obs, setObs] = useState('');

  const totalPendente = items.reduce((sum, i) => sum + (Number(i.valor) - Number(i.valor_pago || 0)), 0);
  const fmtCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const label = tipo === 'receita' ? 'recebimento' : 'pagamento';

  const handleConfirm = () => {
    onConfirm({ forma_pagamento: forma, observacoes: obs || undefined });
    setForma('');
    setObs('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Informar {label} em massa</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg bg-muted p-3 text-sm space-y-1">
            <p><strong>{items.length}</strong> {items.length === 1 ? 'item selecionado' : 'itens selecionados'}</p>
            <p>Total pendente: <strong>{fmtCurrency(totalPendente)}</strong></p>
          </div>
          <div className="space-y-2">
            <Label>Forma de pagamento</Label>
            <Select value={forma} onValueChange={setForma}>
              <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pix">PIX</SelectItem>
                <SelectItem value="dinheiro">Dinheiro</SelectItem>
                <SelectItem value="cartao_credito">Cartão de Crédito</SelectItem>
                <SelectItem value="cartao_debito">Cartão de Débito</SelectItem>
                <SelectItem value="boleto">Boleto</SelectItem>
                <SelectItem value="transferencia">Transferência</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Observações (opcional)</Label>
            <Textarea value={obs} onChange={e => setObs(e.target.value)} placeholder="Observações do lote..." rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleConfirm} disabled={!forma || isPending}>Confirmar {label}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
