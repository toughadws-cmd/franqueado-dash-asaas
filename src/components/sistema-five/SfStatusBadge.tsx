import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Check, Undo2, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

interface SfStatusBadgeProps {
  item: any;
  onStatusChange: (id: string, updates: any) => void;
}

function getStatus(item: any) {
  const valorPago = Number(item.valor_pago || 0);
  const valor = Number(item.valor);
  if (valorPago >= valor && valor > 0) return 'pago';
  if (item.data_vencimento < format(new Date(), 'yyyy-MM-dd') && valorPago < valor) return 'vencido';
  if (valorPago > 0 && valorPago < valor) return 'parcial';
  return 'pendente';
}

export function SfStatusBadge({ item, onStatusChange }: SfStatusBadgeProps) {
  const status = getStatus(item);
  const isReceita = item.tipo === 'receber';
  const pagoLabel = isReceita ? 'Recebido' : 'Pago';
  const marcarLabel = isReceita ? 'Marcar como recebido' : 'Marcar como pago';
  const desfazerLabel = isReceita ? 'Desfazer recebimento' : 'Desfazer pagamento';

  const handleMarcarPago = () => {
    onStatusChange(item.id, {
      valor_pago: Number(item.valor),
      status: 'pago',
      data_pagamento: format(new Date(), 'yyyy-MM-dd'),
    });
  };

  const handleDesfazer = () => {
    onStatusChange(item.id, {
      valor_pago: 0,
      status: 'pendente',
      data_pagamento: null,
      forma_pagamento: null,
    });
  };

  const handleReabrir = () => {
    onStatusChange(item.id, {
      data_vencimento: format(new Date(), 'yyyy-MM-dd'),
      status: 'pendente',
    });
  };

  const badgeVariant = status === 'pago' ? 'default' : status === 'vencido' ? 'destructive' : 'secondary';
  const badgeClass =
    status === 'pago'
      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0'
      : status === 'vencido'
        ? ''
        : status === 'parcial'
          ? 'bg-blue-500/20 text-blue-700 dark:text-blue-400 border-0'
          : 'bg-amber-500/20 text-amber-700 dark:text-amber-400 border-0';

  const statusLabel =
    status === 'pago' ? pagoLabel :
    status === 'vencido' ? 'Vencido' :
    status === 'parcial' ? 'Parcial' : 'Pendente';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="cursor-pointer focus:outline-none">
          <Badge variant={badgeVariant} className={`${badgeClass} hover:opacity-80 transition-opacity`}>
            {statusLabel}
          </Badge>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[180px]">
        {status === 'pago' && (
          <DropdownMenuItem onClick={handleDesfazer}>
            <Undo2 className="h-4 w-4 mr-2" /> {desfazerLabel}
          </DropdownMenuItem>
        )}
        {status === 'vencido' && (
          <>
            <DropdownMenuItem onClick={handleMarcarPago}>
              <Check className="h-4 w-4 mr-2" /> {marcarLabel}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleReabrir}>
              <RefreshCw className="h-4 w-4 mr-2" /> Reabrir (vencimento hoje)
            </DropdownMenuItem>
          </>
        )}
        {(status === 'pendente' || status === 'parcial') && (
          <DropdownMenuItem onClick={handleMarcarPago}>
            <Check className="h-4 w-4 mr-2" /> {marcarLabel}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { getStatus };
