import { useMemo } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Flame, Sun, Snowflake, Clock } from "lucide-react";
import { AgendamentoCard } from "./AgendamentoCard";
import type { Agendamento } from "@/hooks/useAgendamentos";

interface Props {
  date: Date;
  agendamentos: Agendamento[];
  onStatusChange: (id: string, status: Agendamento["status"], dataRetorno?: string) => void;
  onEdit: (agendamento: Agendamento) => void;
  onDelete: (id: string) => void;
  escolaMap?: Map<string, string>;
}

export function DayBriefing({ date, agendamentos, onStatusChange, onEdit, onDelete, escolaMap }: Props) {
  const dayKey = format(date, "yyyy-MM-dd");
  const dayAgendamentos = useMemo(() =>
    agendamentos
      .filter((a) => a.data_agendamento === dayKey)
      .sort((a, b) => (a.horario || "").localeCompare(b.horario || "")),
    [agendamentos, dayKey]
  );

  const quentes = dayAgendamentos.filter((a) => a.temperatura === "quente").length;
  const mornos = dayAgendamentos.filter((a) => a.temperatura === "morno").length;
  const frios = dayAgendamentos.filter((a) => a.temperatura === "frio").length;

  return (
    <div className="flex flex-col h-full">
      <div className="mb-4">
        <h3 className="text-lg font-bold">{format(date, "EEEE", { locale: ptBR })}</h3>
        <p className="text-sm text-muted-foreground">{format(date, "dd 'de' MMMM", { locale: ptBR })}</p>
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-1.5 text-sm">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="font-semibold">{dayAgendamentos.length}</span>
          <span className="text-muted-foreground">total</span>
        </div>
        {quentes > 0 && (
          <div className="flex items-center gap-1 text-sm">
            <Flame className="h-3.5 w-3.5 text-red-500" />
            <span className="font-medium text-red-500">{quentes}</span>
          </div>
        )}
        {mornos > 0 && (
          <div className="flex items-center gap-1 text-sm">
            <Sun className="h-3.5 w-3.5 text-yellow-500" />
            <span className="font-medium text-yellow-500">{mornos}</span>
          </div>
        )}
        {frios > 0 && (
          <div className="flex items-center gap-1 text-sm">
            <Snowflake className="h-3.5 w-3.5 text-blue-400" />
            <span className="font-medium text-blue-400">{frios}</span>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        {dayAgendamentos.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <p className="text-sm">Nenhum agendamento neste dia</p>
          </div>
        ) : (
          dayAgendamentos.map((a) => (
            <AgendamentoCard
              key={a.id}
              agendamento={a}
              onStatusChange={onStatusChange}
              onEdit={onEdit}
              onDelete={onDelete}
              escolaNome={a.escola_id ? escolaMap?.get(a.escola_id) : undefined}
            />
          ))
        )}
      </div>
    </div>
  );
}
