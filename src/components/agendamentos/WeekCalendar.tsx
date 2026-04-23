import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { format, addDays, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { AgendamentoCard } from "./AgendamentoCard";
import type { Agendamento } from "@/hooks/useAgendamentos";

interface Props {
  agendamentos: Agendamento[];
  weekStart: Date;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  onStatusChange: (id: string, status: Agendamento["status"], dataRetorno?: string) => void;
  onEdit: (agendamento: Agendamento) => void;
  onDelete: (id: string) => void;
  escolaMap?: Map<string, string>;
}

export function WeekCalendar({ agendamentos, weekStart, onPrevWeek, onNextWeek, selectedDate, onSelectDate, onStatusChange, onEdit, onDelete, escolaMap }: Props) {
  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  }, [weekStart]);

  const agendamentosByDay = useMemo(() => {
    const map: Record<string, Agendamento[]> = {};
    days.forEach((d) => {
      const key = format(d, "yyyy-MM-dd");
      map[key] = agendamentos
        .filter((a) => a.data_agendamento === key)
        .sort((a, b) => (a.horario || "").localeCompare(b.horario || ""));
    });
    return map;
  }, [agendamentos, days]);

  const today = new Date();

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <Button variant="ghost" size="icon" onClick={onPrevWeek}><ChevronLeft className="h-5 w-5" /></Button>
        <h3 className="text-sm font-semibold text-muted-foreground">
          {format(weekStart, "dd MMM", { locale: ptBR })} — {format(addDays(weekStart, 6), "dd MMM yyyy", { locale: ptBR })}
        </h3>
        <Button variant="ghost" size="icon" onClick={onNextWeek}><ChevronRight className="h-5 w-5" /></Button>
      </div>

      <div className="grid grid-cols-7 gap-1 flex-1 min-h-0">
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const isToday = isSameDay(day, today);
          const isSelected = isSameDay(day, selectedDate);
          const dayAgendamentos = agendamentosByDay[key] || [];

          return (
            <div
              key={key}
              className={cn(
                "flex flex-col rounded-lg border p-1 cursor-pointer transition-all min-h-[100px]",
                isSelected ? "border-primary bg-primary/5" : "border-border/30 hover:border-border/60",
                isToday && !isSelected && "border-primary/30 bg-primary/[0.02]"
              )}
              onClick={() => onSelectDate(day)}
            >
              <div className="text-center mb-1">
                <p className="text-[9px] uppercase text-muted-foreground font-medium">
                  {format(day, "EEE", { locale: ptBR })}
                </p>
                <p className={cn(
                  "text-sm font-bold leading-tight",
                  isToday ? "text-primary" : "text-foreground"
                )}>
                  {format(day, "dd")}
                </p>
                {dayAgendamentos.length > 0 && (
                  <p className="text-[9px] text-muted-foreground">{dayAgendamentos.length} agend.</p>
                )}
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto">
                {dayAgendamentos.slice(0, 2).map((a) => (
                  <AgendamentoCard
                    key={a.id}
                    agendamento={a}
                    onStatusChange={onStatusChange}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    compact
                    escolaNome={a.escola_id ? escolaMap?.get(a.escola_id) : undefined}
                  />
                ))}
                {dayAgendamentos.length > 2 && (
                  <p className="text-[9px] text-center text-muted-foreground">+{dayAgendamentos.length - 2} mais</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
