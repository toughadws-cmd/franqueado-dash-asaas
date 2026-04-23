import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { MoreVertical, Check, X, CalendarClock, RotateCcw, Flame, Sun, Snowflake, Phone, Trash2, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ptBR } from "date-fns/locale";
import { format } from "date-fns";
import type { Agendamento } from "@/hooks/useAgendamentos";

interface Props {
  agendamento: Agendamento;
  onStatusChange: (id: string, status: Agendamento["status"], dataRetorno?: string) => void;
  onEdit: (agendamento: Agendamento) => void;
  onDelete?: (id: string) => void;
  compact?: boolean;
  escolaNome?: string;
}

const cursoBg: Record<string, string> = {
  Kids: "bg-yellow-500/15 border-yellow-500/40",
  Adventure: "bg-green-500/15 border-green-500/40",
  Connect: "bg-purple-500/15 border-purple-500/40",
  Discover: "bg-blue-500/15 border-blue-500/40",
};

const tempIcons = {
  quente: { icon: Flame, color: "text-red-500" },
  morno: { icon: Sun, color: "text-yellow-500" },
  frio: { icon: Snowflake, color: "text-blue-400" },
};

const statusLabels: Record<string, { label: string; color: string }> = {
  agendado: { label: "Agendado", color: "bg-primary/20 text-primary" },
  compareceu: { label: "Compareceu", color: "bg-green-500/20 text-green-600" },
  nao_compareceu: { label: "Não compareceu", color: "bg-red-500/20 text-red-600" },
  remarcado: { label: "Remarcado", color: "bg-yellow-500/20 text-yellow-600" },
  retorno_venda: { label: "Retorno", color: "bg-blue-500/20 text-blue-600" },
};

export function AgendamentoCard({ agendamento, onStatusChange, onEdit, onDelete, compact, escolaNome }: Props) {
  const [retornoOpen, setRetornoOpen] = useState(false);
  const [retornoDate, setRetornoDate] = useState<Date | undefined>();
  const TempIcon = tempIcons[agendamento.temperatura]?.icon || Sun;
  const tempColor = tempIcons[agendamento.temperatura]?.color || "";
  const cursoBgClass = agendamento.curso ? cursoBg[agendamento.curso] || "" : "border-border/50";
  const st = statusLabels[agendamento.status] || statusLabels.agendado;

  function handleRetorno() {
    if (retornoDate) {
      onStatusChange(agendamento.id, "retorno_venda", format(retornoDate, "yyyy-MM-dd"));
      setRetornoOpen(false);
    }
  }

  // Compact card for week calendar
  if (compact) {
    return (
      <div
        className={cn("rounded-md border p-1 transition-all cursor-pointer hover:ring-1 hover:ring-primary/40", cursoBgClass)}
        onClick={(e) => { e.stopPropagation(); onEdit(agendamento); }}
      >
        <div className="flex items-center gap-1">
          <span className="text-[9px] font-mono text-muted-foreground">{agendamento.horario?.slice(0, 5)}</span>
          <TempIcon className={cn("h-2.5 w-2.5", tempColor)} />
          {escolaNome && (
            <span className="text-[8px] text-muted-foreground truncate flex items-center gap-0.5">
              <Building2 className="h-2 w-2 shrink-0" />
              {escolaNome}
            </span>
          )}
        </div>
        <p className="text-[10px] font-medium truncate leading-tight">{agendamento.nome}</p>
      </div>
    );
  }

  // Full card
  return (
    <div className={cn("rounded-xl border-2 p-3 transition-all cursor-pointer curso-glow hover:ring-1 hover:ring-primary/40", cursoBgClass)}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0" onClick={() => onEdit(agendamento)}>
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-xs font-mono text-muted-foreground">{agendamento.horario?.slice(0, 5)}</span>
            <TempIcon className={cn("h-3.5 w-3.5", tempColor)} />
          </div>
          <p className="text-sm font-semibold truncate">{agendamento.nome}</p>
          {escolaNome && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 mt-1 gap-1">
              <Building2 className="h-2.5 w-2.5" />
              {escolaNome}
            </Badge>
          )}
          {agendamento.telefone && (
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
              <Phone className="h-3 w-3" /> {agendamento.telefone}
            </p>
          )}
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            {agendamento.curso && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">{agendamento.curso}</Badge>
            )}
            <Badge variant="secondary" className={cn("text-[10px] px-1.5 py-0", st.color)}>{st.label}</Badge>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onStatusChange(agendamento.id, "compareceu")}>
              <Check className="h-4 w-4 mr-2 text-green-500" /> Compareceu
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onStatusChange(agendamento.id, "nao_compareceu")}>
              <X className="h-4 w-4 mr-2 text-red-500" /> Não Compareceu
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onEdit(agendamento)}>
              <RotateCcw className="h-4 w-4 mr-2" /> Remarcar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setRetornoOpen(true)}>
              <CalendarClock className="h-4 w-4 mr-2 text-blue-500" /> Data de Retorno
            </DropdownMenuItem>
            {onDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onDelete(agendamento.id)} className="text-destructive focus:text-destructive">
                  <Trash2 className="h-4 w-4 mr-2" /> Excluir
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Retorno date picker as Dialog */}
      <Dialog open={retornoOpen} onOpenChange={setRetornoOpen}>
        <DialogContent className="sm:max-w-[340px]">
          <DialogHeader>
            <DialogTitle>Data de Retorno</DialogTitle>
          </DialogHeader>
          <Calendar
            mode="single"
            selected={retornoDate}
            onSelect={setRetornoDate}
            locale={ptBR}
            className="pointer-events-auto mx-auto"
          />
          <DialogFooter>
            <Button size="sm" className="w-full" onClick={handleRetorno} disabled={!retornoDate}>
              Confirmar Retorno
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
