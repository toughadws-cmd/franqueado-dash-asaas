import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

interface EditarLancamentoDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  lancamento: any;
  tipo: 'receita' | 'despesa';
  onSave: (data: any) => void;
  isPending?: boolean;
}

const TIPOS_DESPESA = [
  { value: 'fixa', label: 'Fixa' },
  { value: 'variavel', label: 'Variável' },
  { value: 'folha_pagamento', label: 'Folha de Pagamento' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'imposto', label: 'Imposto' },
];

export function EditarLancamentoDialog({ open, onOpenChange, lancamento, tipo, onSave, isPending }: EditarLancamentoDialogProps) {
  const [form, setForm] = useState<any>({});

  useEffect(() => {
    if (lancamento && open) {
      setForm({
        valor: lancamento.valor,
        data_vencimento: lancamento.data_vencimento,
        observacoes: lancamento.observacoes || '',
        valor_pago: lancamento.valor_pago || 0,
        forma_pagamento: lancamento.forma_pagamento || '',
        ...(tipo === 'receita' ? { tipo: lancamento.tipo, nome_tipo_custom: lancamento.nome_tipo_custom || '' } : {}),
        ...(tipo === 'despesa' ? { nome: lancamento.nome, favorecido: lancamento.favorecido || '', tipo: lancamento.tipo } : {}),
      });
    }
  }, [lancamento, open, tipo]);

  const handleSave = () => {
    onSave({ id: lancamento.id, ...form });
  };

  const receitaCategorias = [
    { value: 'mensalidade', label: 'Mensalidade' },
    { value: 'material', label: 'Material Didático' },
    { value: 'taxa_matricula', label: 'Taxa de Matrícula' },
    { value: 'renegociacao', label: 'Renegociação' },
    { value: 'cantina', label: 'Cantina' },
    { value: 'multa_rescisao', label: 'Multa Rescisão' },
    { value: 'reposicao', label: 'Reposição' },
    { value: 'outro', label: 'Outro' },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar Lançamento</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {tipo === 'receita' && (
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={form.tipo || ''} onValueChange={v => setForm((p: any) => ({ ...p, tipo: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {receitaCategorias.map(c => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.tipo === 'material' && (
                <p className="text-xs text-muted-foreground">
                  Livro vinculado: <span className="font-medium text-foreground">{lancamento?.ped_livros?.nome || 'Livro não vinculado'}</span>
                </p>
              )}
            </div>
          )}

          {tipo === 'despesa' && (
            <>
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={form.tipo || ''} onValueChange={v => setForm((p: any) => ({ ...p, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TIPOS_DESPESA.map(c => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Input value={form.nome || ''} onChange={e => setForm((p: any) => ({ ...p, nome: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Favorecido</Label>
                <Input value={form.favorecido || ''} onChange={e => setForm((p: any) => ({ ...p, favorecido: e.target.value }))} />
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label>Valor</Label>
            <Input type="number" step="0.01" value={form.valor || ''} onChange={e => setForm((p: any) => ({ ...p, valor: parseFloat(e.target.value) }))} />
          </div>

          <div className="space-y-2">
            <Label>Valor {tipo === 'receita' ? 'Recebido' : 'Pago'}</Label>
            <Input type="number" step="0.01" value={form.valor_pago ?? ''} onChange={e => setForm((p: any) => ({ ...p, valor_pago: parseFloat(e.target.value) || 0 }))} />
          </div>

          <div className="space-y-2">
            <Label>Forma de Pagamento</Label>
            <Select value={form.forma_pagamento || ''} onValueChange={v => setForm((p: any) => ({ ...p, forma_pagamento: v }))}>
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
            <Label>Vencimento</Label>
            <Input type="date" value={form.data_vencimento || ''} onChange={e => setForm((p: any) => ({ ...p, data_vencimento: e.target.value }))} />
          </div>

          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea value={form.observacoes || ''} onChange={e => setForm((p: any) => ({ ...p, observacoes: e.target.value }))} rows={2} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? 'Salvando...' : 'Salvar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
