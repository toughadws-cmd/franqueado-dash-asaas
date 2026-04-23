import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Check, Undo2, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

interface StatusBadgeDropdownProps {
  item: any;
  tipo: 'receita' | 'despesa';
  onStatusChange: (id: string, updates: any) => void;
}

function getStatus(item: any) {
  const valorPago = Number(item.valor_pago || 0);
  const valor = Number(item.valor);
  if (valorPago >= valor && valor > 0) return 'pago';
  if (item.data_vencimento < format(new Date(), 'yyyy-MM-dd')) return 'atrasado';
  return 'em_aberto';
}

export function StatusBadgeDropdown({ item, tipo, onStatusChange }: StatusBadgeDropdownProps) {
  const status = getStatus(item);
  const isReceita = tipo === 'receita';
  const pagoLabel = isReceita ? 'Recebido' : 'Pago';
  const marcarLabel = isReceita ? 'Marcar como recebido' : 'Marcar como pago';
  const desfazerLabel = isReceita ? 'Desfazer recebimento' : 'Desfazer pagamento';

  const handleMarcarPago = () => {
    onStatusChange(item.id, {
      valor_pago: Number(item.valor),
      pago: true,
      data_pagamento: format(new Date(), 'yyyy-MM-dd'),
    });
  };

  const handleDesfazer = () => {
    onStatusChange(item.id, {
      valor_pago: 0,
      pago: false,
      data_pagamento: null,
      forma_pagamento: null,
    });
  };

  const handleReabrir = () => {
    onStatusChange(item.id, {
      data_vencimento: format(new Date(), 'yyyy-MM-dd'),
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="cursor-pointer focus:outline-none">
          <Badge
            variant={status === 'pago' ? 'default' : status === 'atrasado' ? 'destructive' : 'secondary'}
            className={
              (status === 'pago'
                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0'
                : status === 'atrasado'
                  ? ''
                  : 'bg-amber-500/20 text-amber-700 dark:text-amber-400 border-0') +
              ' hover:opacity-80 transition-opacity'
            }
          >
            {status === 'pago' ? pagoLabel : status === 'atrasado' ? 'Atrasado' : 'Em aberto'}
          </Badge>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[180px]">
        {status === 'pago' && (
          <DropdownMenuItem onClick={handleDesfazer}>
            <Undo2 className="h-4 w-4 mr-2" /> {desfazerLabel}
          </DropdownMenuItem>
        )}
        {status === 'atrasado' && (
          <>
            <DropdownMenuItem onClick={handleMarcarPago}>
              <Check className="h-4 w-4 mr-2" /> {marcarLabel}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleReabrir}>
              <RefreshCw className="h-4 w-4 mr-2" /> Reabrir (vencimento hoje)
            </DropdownMenuItem>
          </>
        )}
        {status === 'em_aberto' && (
          <DropdownMenuItem onClick={handleMarcarPago}>
            <Check className="h-4 w-4 mr-2" /> {marcarLabel}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
