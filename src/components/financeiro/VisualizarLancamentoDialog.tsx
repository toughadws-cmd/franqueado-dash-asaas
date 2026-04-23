import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useFinanceiroHistorico } from '@/hooks/useFinanceiroHistorico';
import { format } from 'date-fns';
import { Clock, CreditCard, Send, Edit, XCircle, PlusCircle } from 'lucide-react';

interface VisualizarLancamentoDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  lancamento: any;
  tipo: 'receita' | 'despesa';
}

const acaoIcons: Record<string, any> = {
  criacao: PlusCircle,
  pagamento: CreditCard,
  recebimento: CreditCard,
  cobranca_enviada: Send,
  edicao: Edit,
  cancelamento: XCircle,
};

const acaoLabels: Record<string, string> = {
  criacao: 'Criação',
  pagamento: 'Pagamento',
  recebimento: 'Recebimento',
  cobranca_enviada: 'Cobrança enviada',
  edicao: 'Edição',
  cancelamento: 'Cancelamento',
};

export function VisualizarLancamentoDialog({ open, onOpenChange, lancamento, tipo }: VisualizarLancamentoDialogProps) {
  const { historico, isLoading } = useFinanceiroHistorico(lancamento?.id);
  const fmtCurrency = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  if (!lancamento) return null;

  const saldo = Number(lancamento.valor) - Number(lancamento.valor_pago || 0);
  const status = Number(lancamento.valor_pago || 0) >= Number(lancamento.valor) && Number(lancamento.valor) > 0
    ? 'pago'
    : lancamento.data_vencimento < format(new Date(), 'yyyy-MM-dd')
      ? 'atrasado'
      : 'em_aberto';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalhes do Lançamento</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground">Tipo</span>
              <p className="font-medium capitalize">{lancamento.nome_tipo_custom || lancamento.tipo || lancamento.nome}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Status</span>
              <div className="mt-0.5">
                <Badge variant={status === 'pago' ? 'default' : status === 'atrasado' ? 'destructive' : 'secondary'}
                  className={status === 'pago' ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400' : status === 'atrasado' ? '' : 'bg-amber-500/20 text-amber-700 dark:text-amber-400'}>
                  {status === 'pago' ? (tipo === 'receita' ? 'Recebido' : 'Pago') : status === 'atrasado' ? 'Atrasado' : 'Em aberto'}
                </Badge>
              </div>
            </div>
            {tipo === 'receita' && lancamento.tipo === 'material' && (
              <div className="col-span-2">
                <span className="text-muted-foreground">Livro</span>
                <p className="font-medium">{lancamento.ped_livros?.nome || 'Livro não vinculado'}</p>
              </div>
            )}
            <div>
              <span className="text-muted-foreground">Vencimento</span>
              <p className="font-medium">{format(new Date(lancamento.data_vencimento + 'T12:00:00'), 'dd/MM/yyyy')}</p>
            </div>
            {lancamento.data_pagamento && (
              <div>
                <span className="text-muted-foreground">{tipo === 'receita' ? 'Recebimento' : 'Pagamento'}</span>
                <p className="font-medium">{format(new Date(lancamento.data_pagamento + 'T12:00:00'), 'dd/MM/yyyy')}</p>
              </div>
            )}
            <div>
              <span className="text-muted-foreground">Valor total</span>
              <p className="font-medium">{fmtCurrency(Number(lancamento.valor))}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Saldo pendente</span>
              <p className="font-bold text-primary">{fmtCurrency(saldo)}</p>
            </div>
          </div>

          {lancamento.observacoes && (
            <div className="text-sm">
              <span className="text-muted-foreground">Observações</span>
              <p className="mt-1">{lancamento.observacoes}</p>
            </div>
          )}

          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4" /> Histórico
            </h4>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            ) : historico.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum registro</p>
            ) : (
              <div className="space-y-3">
                {historico.map((h: any) => {
                  const Icon = acaoIcons[h.acao] || Clock;
                  return (
                    <div key={h.id} className="flex gap-3 text-sm">
                      <div className="mt-0.5">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{acaoLabels[h.acao] || h.acao}</p>
                        {h.valor && <p className="text-muted-foreground">{fmtCurrency(Number(h.valor))}</p>}
                        {h.forma_pagamento && <p className="text-muted-foreground capitalize">{h.forma_pagamento.replace('_', ' ')}</p>}
                        {h.observacoes && <p className="text-muted-foreground">{h.observacoes}</p>}
                        <p className="text-xs text-muted-foreground/60 mt-0.5">
                          {format(new Date(h.created_at), 'dd/MM/yyyy HH:mm')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
