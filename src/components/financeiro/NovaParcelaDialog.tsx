import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

const TIPOS = [
  { value: 'renegociacao', label: 'Renegociação' },
  { value: 'mensalidade', label: 'Mensalidade' },
  { value: 'material', label: 'Material Didático' },
  { value: 'taxa_matricula', label: 'Taxa de Matrícula' },
  { value: 'cantina', label: 'Cantina' },
  { value: 'multa_rescisao', label: 'Multa Rescisão' },
  { value: 'reposicao', label: 'Reposição' },
  { value: 'outro', label: 'Outro' },
];

interface NovaParcelaDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  alunoId?: string;
  alunoNome?: string;
  escolaId: string;
  onCreateParcelas: (parcelas: Array<{
    escola_id: string;
    aluno_id?: string;
    tipo: string;
    valor: number;
    data_vencimento: string;
    mes_referencia: number;
    ano_referencia: number;
    observacoes?: string;
    total_parcelas?: number;
    parcela_atual?: number;
  }>) => void;
  isPending?: boolean;
}

export function NovaParcelaDialog({ open, onOpenChange, alunoId, alunoNome, escolaId, onCreateParcelas, isPending }: NovaParcelaDialogProps) {
  const [tipo, setTipo] = useState('renegociacao');
  const [valor, setValor] = useState('');
  const [dataVencimento, setDataVencimento] = useState('');
  const [totalParcelas, setTotalParcelas] = useState('1');
  const [observacoes, setObservacoes] = useState('');

  const reset = () => {
    setTipo('renegociacao');
    setValor('');
    setDataVencimento('');
    setTotalParcelas('1');
    setObservacoes('');
  };

  const handleSave = () => {
    if (!valor || !dataVencimento) return;
    const total = Math.max(1, Number(totalParcelas) || 1);
    const baseDate = new Date(dataVencimento + 'T12:00:00');
    const parcelas = [];

    for (let i = 0; i < total; i++) {
      const venc = new Date(baseDate);
      venc.setMonth(venc.getMonth() + i);
      const vencStr = venc.toISOString().split('T')[0];
      parcelas.push({
        escola_id: escolaId,
        aluno_id: alunoId || undefined,
        tipo,
        valor: Number(valor),
        data_vencimento: vencStr,
        mes_referencia: venc.getMonth() + 1,
        ano_referencia: venc.getFullYear(),
        observacoes: observacoes || undefined,
        total_parcelas: total > 1 ? total : undefined,
        parcela_atual: total > 1 ? i + 1 : undefined,
      });
    }

    onCreateParcelas(parcelas);
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar Parcela</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {alunoNome && (
            <div className="rounded-md bg-muted px-3 py-2 text-sm">
              <span className="text-muted-foreground">Aluno:</span>{' '}
              <span className="font-medium">{alunoNome}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label>Tipo</Label>
            <Select value={tipo} onValueChange={setTipo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIPOS.map(t => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Valor (R$)</Label>
            <Input type="number" step="0.01" min="0" value={valor} onChange={e => setValor(e.target.value)} placeholder="0,00" />
          </div>

          <div className="space-y-2">
            <Label>Primeiro Vencimento</Label>
            <Input type="date" value={dataVencimento} onChange={e => setDataVencimento(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Número de Parcelas</Label>
            <Input type="number" min="1" value={totalParcelas} onChange={e => setTotalParcelas(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea value={observacoes} onChange={e => setObservacoes(e.target.value)} rows={2} placeholder="Ex: Renegociação de débito anterior" />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={isPending || !valor || !dataVencimento}>
            {isPending ? 'Salvando...' : `Criar ${Number(totalParcelas) > 1 ? Number(totalParcelas) + ' parcelas' : 'parcela'}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
