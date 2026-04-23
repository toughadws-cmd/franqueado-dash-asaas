import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { User, ArrowRight, Clock, CheckCircle2 } from 'lucide-react';
import type { Chamado } from '@/hooks/useChamados';

interface ChamadoCardProps {
  chamado: Chamado;
  solicitanteNome: string;
  responsavelNome: string;
  onClick: () => void;
}

export function ChamadoCard({ chamado, solicitanteNome, responsavelNome, onClick }: ChamadoCardProps) {
  const isOpen = chamado.status === 'aberto';
  return (
    <Card
      className="cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all"
      onClick={onClick}
    >
      <CardContent className="pt-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground truncate">{chamado.titulo}</p>
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
              {chamado.descricao}
            </p>
          </div>
          <Badge
            variant={isOpen ? 'default' : 'secondary'}
            className={
              isOpen
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
            }
          >
            {isOpen ? (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" /> Aberto
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> Concluído
              </span>
            )}
          </Badge>
        </div>

        <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground pt-1">
          <span className="flex items-center gap-1">
            <User className="h-3 w-3" /> {solicitanteNome}
          </span>
          <ArrowRight className="h-3 w-3 opacity-50" />
          <span className="flex items-center gap-1">
            <User className="h-3 w-3" /> {responsavelNome}
          </span>
          <span className="ml-auto">
            {format(new Date(chamado.created_at), 'dd/MM/yyyy HH:mm')}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
