import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

interface SfLancamentoFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: any) => void;
  categorias: any[];
  clientes: any[];
  fornecedores: any[];
  contas: any[];
  lancamento?: any;
}

export function SfLancamentoFormDialog({
  open, onOpenChange, onSave, categorias, clientes, fornecedores, contas, lancamento
}: SfLancamentoFormDialogProps) {
  const isEdit = !!lancamento;
  const [form, setForm] = useState({
    tipo: 'receber', descricao: '', valor: '', data_vencimento: '',
    categoria_id: '', cliente_id: '', fornecedor_id: '', conta_id: '',
    recorrente: false, num_parcelas: '1', observacoes: '',
  });

  useEffect(() => {
    if (lancamento) {
      setForm({
        tipo: lancamento.tipo || 'receber',
        descricao: lancamento.descricao || '',
        valor: String(lancamento.valor || ''),
        data_vencimento: lancamento.data_vencimento || '',
        categoria_id: lancamento.categoria_id || '',
        cliente_id: lancamento.cliente_id || '',
        fornecedor_id: lancamento.fornecedor_id || '',
        conta_id: lancamento.conta_id || '',
        recorrente: lancamento.recorrente || false,
        num_parcelas: String(lancamento.num_parcelas || 1),
        observacoes: lancamento.observacoes || '',
      });
    } else {
      setForm({ tipo: 'receber', descricao: '', valor: '', data_vencimento: '', categoria_id: '', cliente_id: '', fornecedor_id: '', conta_id: '', recorrente: false, num_parcelas: '1', observacoes: '' });
    }
  }, [lancamento, open]);

  const handleSave = () => {
    if (!form.descricao.trim() || !form.valor || !form.data_vencimento) return;
    onSave({
      ...form,
      valor: Number(form.valor),
      num_parcelas: Number(form.num_parcelas) || 1,
      categoria_id: form.categoria_id || null,
      cliente_id: form.cliente_id || null,
      fornecedor_id: form.fornecedor_id || null,
      conta_id: form.conta_id || null,
    });
    onOpenChange(false);
  };

  const filteredCategorias = categorias.filter(c => c.tipo === (form.tipo === 'receber' ? 'receita' : 'despesa'));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Editar Lançamento' : 'Novo Lançamento'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {!isEdit && (
            <div>
              <Label>Tipo</Label>
              <Select value={form.tipo} onValueChange={v => setForm({ ...form, tipo: v, categoria_id: '', cliente_id: '', fornecedor_id: '' })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="receber">A Receber</SelectItem>
                  <SelectItem value="pagar">A Pagar</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label>Descrição *</Label>
            <Input value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Valor *</Label>
              <Input type="number" value={form.valor} onChange={e => setForm({ ...form, valor: e.target.value })} />
            </div>
            <div>
              <Label>Vencimento *</Label>
              <Input type="date" value={form.data_vencimento} onChange={e => setForm({ ...form, data_vencimento: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Categoria</Label>
            <Select value={form.categoria_id} onValueChange={v => setForm({ ...form, categoria_id: v })}>
              <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
              <SelectContent>
                {filteredCategorias.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {form.tipo === 'receber' && (
            <div>
              <Label>Cliente</Label>
              <Select value={form.cliente_id} onValueChange={v => setForm({ ...form, cliente_id: v })}>
                <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                <SelectContent>{clientes.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          {form.tipo === 'pagar' && (
            <div>
              <Label>Fornecedor</Label>
              <Select value={form.fornecedor_id} onValueChange={v => setForm({ ...form, fornecedor_id: v })}>
                <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                <SelectContent>{fornecedores.map(f => <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label>Conta</Label>
            <Select value={form.conta_id} onValueChange={v => setForm({ ...form, conta_id: v })}>
              <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
              <SelectContent>{contas.map(c => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {!isEdit && (
            <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
              <Label className="cursor-pointer">Recorrente / Parcelado</Label>
              <Switch checked={form.recorrente} onCheckedChange={v => setForm({ ...form, recorrente: v })} />
            </div>
          )}
          {form.recorrente && !isEdit && (
            <div>
              <Label>Número de parcelas</Label>
              <Input type="number" min="2" max="60" value={form.num_parcelas} onChange={e => setForm({ ...form, num_parcelas: e.target.value })} />
            </div>
          )}
          <div>
            <Label>Observações</Label>
            <Textarea value={form.observacoes} onChange={e => setForm({ ...form, observacoes: e.target.value })} rows={2} />
          </div>
          <Button onClick={handleSave} className="w-full">{isEdit ? 'Salvar' : 'Criar'}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
