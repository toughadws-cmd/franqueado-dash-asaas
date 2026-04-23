import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';

interface SfPagamentoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lancamento: any;
  onConfirm: (data: { valor: number; forma_pagamento: string; observacoes: string; data_pagamento: string }) => void;
}

const formasPagamento = ['PIX', 'Boleto', 'Cartão Crédito', 'Cartão Débito', 'Transferência', 'Dinheiro', 'Cheque'];

export function SfPagamentoDialog({ open, onOpenChange, lancamento, onConfirm }: SfPagamentoDialogProps) {
  const restante = lancamento ? Number(lancamento.valor) - Number(lancamento.valor_pago || 0) : 0;
  const [valor, setValor] = useState('');
  const [forma, setForma] = useState('');
  const [obs, setObs] = useState('');
  const [dataPag, setDataPag] = useState(format(new Date(), 'yyyy-MM-dd'));

  const handleConfirm = () => {
    const v = Number(valor);
    if (v <= 0 || v > restante) return;
    onConfirm({ valor: v, forma_pagamento: forma, observacoes: obs, data_pagamento: dataPag });
    setValor(''); setForma(''); setObs('');
    onOpenChange(false);
  };

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  if (!lancamento) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Informar Pagamento</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="p-3 rounded-md bg-muted/50">
            <p className="text-sm"><span className="text-muted-foreground">Lançamento:</span> {lancamento.descricao}</p>
            <p className="text-sm"><span className="text-muted-foreground">Valor total:</span> {fmt(Number(lancamento.valor))}</p>
            <p className="text-sm"><span className="text-muted-foreground">Já pago:</span> {fmt(Number(lancamento.valor_pago || 0))}</p>
            <p className="text-sm font-semibold"><span className="text-muted-foreground">Restante:</span> {fmt(restante)}</p>
          </div>
          <div>
            <Label>Valor do pagamento *</Label>
            <Input type="number" value={valor} onChange={e => setValor(e.target.value)} placeholder={`Máx: ${restante.toFixed(2)}`} />
          </div>
          <div>
            <Label>Data do pagamento</Label>
            <Input type="date" value={dataPag} onChange={e => setDataPag(e.target.value)} />
          </div>
          <div>
            <Label>Forma de pagamento</Label>
            <Select value={forma} onValueChange={setForma}>
              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                {formasPagamento.map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea value={obs} onChange={e => setObs(e.target.value)} rows={2} />
          </div>
          <Button onClick={handleConfirm} className="w-full" disabled={!valor || Number(valor) <= 0 || Number(valor) > restante}>
            Confirmar Pagamento
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
