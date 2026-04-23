import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface SfLancamentoDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lancamento: any;
  categorias: any[];
  clientes: any[];
  fornecedores: any[];
}

export function SfLancamentoDetailDialog({ open, onOpenChange, lancamento, categorias, clientes, fornecedores }: SfLancamentoDetailDialogProps) {
  const [pagamentos, setPagamentos] = useState<any[]>([]);

  useEffect(() => {
    if (!lancamento || !open) return;
    supabase
      .from('sf_pagamentos' as any)
      .select('*')
      .eq('lancamento_id', lancamento.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setPagamentos((data as any[]) || []));
  }, [lancamento, open]);

  if (!lancamento) return null;

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const cat = categorias.find(c => c.id === lancamento.categoria_id);
  const cli = clientes.find(c => c.id === lancamento.cliente_id);
  const forn = fornecedores.find(f => f.id === lancamento.fornecedor_id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalhes do Lançamento</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div><span className="text-muted-foreground">Descrição:</span><p className="font-medium">{lancamento.descricao}</p></div>
            <div><span className="text-muted-foreground">Tipo:</span><p className="font-medium">{lancamento.tipo === 'receber' ? 'A Receber' : 'A Pagar'}</p></div>
            <div><span className="text-muted-foreground">Valor:</span><p className="font-medium">{fmt(Number(lancamento.valor))}</p></div>
            <div><span className="text-muted-foreground">Pago:</span><p className="font-medium">{fmt(Number(lancamento.valor_pago || 0))}</p></div>
            <div><span className="text-muted-foreground">Vencimento:</span><p className="font-medium">{lancamento.data_vencimento}</p></div>
            <div><span className="text-muted-foreground">Status:</span><Badge variant="secondary">{lancamento.status}</Badge></div>
            {cat && <div><span className="text-muted-foreground">Categoria:</span><p className="font-medium">{cat.nome}</p></div>}
            {cli && <div><span className="text-muted-foreground">Cliente:</span><p className="font-medium">{cli.nome}</p></div>}
            {forn && <div><span className="text-muted-foreground">Fornecedor:</span><p className="font-medium">{forn.nome}</p></div>}
          </div>
          {lancamento.observacoes && (
            <div className="text-sm">
              <span className="text-muted-foreground">Observações:</span>
              <p className="mt-1">{lancamento.observacoes}</p>
            </div>
          )}
          <div>
            <h4 className="text-sm font-semibold mb-2">Histórico de Pagamentos</h4>
            {pagamentos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum pagamento registrado.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Forma</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagamentos.map((p: any) => (
                    <TableRow key={p.id}>
                      <TableCell className="text-xs">{p.data_pagamento}</TableCell>
                      <TableCell className="text-xs font-medium">{fmt(Number(p.valor))}</TableCell>
                      <TableCell className="text-xs">{p.forma_pagamento || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
