import { AlertTriangle, Phone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Agendamento } from "@/hooks/useAgendamentos";

interface Props {
  retornos: Agendamento[];
  onDismiss?: (id: string) => Promise<{ error: any }>;
}

export function RetornoAlerts({ retornos, onDismiss }: Props) {
  if (retornos.length === 0) return null;

  return (
    <div className="rounded-xl border-2 border-yellow-500/40 bg-yellow-500/10 p-4 mb-4">
      <div className="flex items-center gap-2 mb-2">
        <AlertTriangle className="h-5 w-5 text-yellow-500" />
        <h4 className="font-semibold text-yellow-600 dark:text-yellow-400">
          Retornos Pendentes ({retornos.length})
        </h4>
      </div>
      <div className="space-y-1.5">
        {retornos.map((r) => (
          <div key={r.id} className="flex items-center gap-2 text-sm">
            <span className="font-medium">{r.nome}</span>
            {r.telefone && (
              <span className="text-muted-foreground flex items-center gap-1">
                <Phone className="h-3 w-3" /> {r.telefone}
              </span>
            )}
            <span className="text-xs text-muted-foreground ml-auto">Retorno: {r.data_retorno}</span>
            {onDismiss && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0"
                onClick={() => onDismiss(r.id)}
                title="Remover retorno"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
