import { useState, useMemo, useEffect } from "react";
import { MatricloudLayout } from "@/components/layout/MatricloudLayout";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Plus, CalendarIcon, Filter } from "lucide-react";
import { startOfWeek, addWeeks, format, addDays, startOfMonth, endOfMonth, startOfDay, endOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useAgendamentos, computeFunnelStats, type Agendamento, type ComparecimentoData, type FunnelPeriod } from "@/hooks/useAgendamentos";
import { useEscolas } from "@/hooks/useEscolas";
import { useLivros } from "@/hooks/useLivros";
import { useAuth } from "@/contexts/AuthContext";
import { EscolaSelectorCTA } from "@/components/EscolaSelectorCTA";
import { supabase } from "@/integrations/supabase/client";
import { AgendamentoFormDialog } from "@/components/agendamentos/AgendamentoFormDialog";
import { WeekCalendar } from "@/components/agendamentos/WeekCalendar";
import { DayBriefing } from "@/components/agendamentos/DayBriefing";
import { RetornoAlerts } from "@/components/agendamentos/RetornoAlerts";
import { CompareceuDialog } from "@/components/agendamentos/CompareceuDialog";
import { SalesFunnelCard } from "@/components/agendamentos/SalesFunnelCard";

interface Profile {
  user_id: string;
  nome: string;
}

export default function Agendamentos() {
  const { escolaIds, isAdmin, isFranqueado } = useAuth();
  const { escolas } = useEscolas();
  const { livros } = useLivros();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [formOpen, setFormOpen] = useState(false);
  const [editData, setEditData] = useState<Agendamento | null>(null);
  const [compareceuOpen, setCompareceuOpen] = useState(false);
  const [compareceuAgendamento, setCompareceuAgendamento] = useState<Agendamento | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [funnelPeriod, setFunnelPeriod] = useState<FunnelPeriod>("week");

  // Filters
  const [filterEscola, setFilterEscola] = useState<string>("all");
  const [filterConsultor, setFilterConsultor] = useState<string>("all");
  const [consultores, setConsultores] = useState<Profile[]>([]);

  const weekStart = useMemo(() => startOfWeek(addWeeks(new Date(), weekOffset), { weekStartsOn: 1 }), [weekOffset]);
  const weekEnd = useMemo(() => format(addDays(weekStart, 6), "yyyy-MM-dd"), [weekStart]);
  const weekStartStr = useMemo(() => format(weekStart, "yyyy-MM-dd"), [weekStart]);

  const { agendamentos, allAgendamentos, createAgendamento, updateAgendamento, updateStatus, deleteAgendamento, registrarComparecimento, retornosPendentes } = useAgendamentos(weekStartStr, weekEnd, funnelPeriod);

  // Build escola map for badge names
  const escolaMap = useMemo(() => new Map(escolas.map(e => [e.id, e.nome])), [escolas]);

  // Escolas the current user can see
  const availableEscolas = useMemo(() => {
    if (isAdmin) return escolas.filter(e => e.ativa);
    return escolas.filter(e => e.ativa && escolaIds.includes(e.id));
  }, [escolas, isAdmin, escolaIds]);

  // Fetch consultores for the filter
  useEffect(() => {
    const fetchConsultores = async () => {
      if (!isAdmin && !isFranqueado) return;
      const targetEscolaId = filterEscola !== "all" ? filterEscola : null;
      let userIds: string[] = [];

      if (targetEscolaId) {
        const { data } = await supabase.from('usuario_escolas').select('user_id').eq('escola_id', targetEscolaId);
        userIds = data?.map(d => d.user_id) || [];
      } else if (escolaIds.length > 0 && !isAdmin) {
        const { data } = await supabase.from('usuario_escolas').select('user_id').in('escola_id', escolaIds);
        userIds = data?.map(d => d.user_id) || [];
      }

      if (userIds.length > 0) {
        const { data } = await supabase.from('profiles').select('user_id, nome').eq('ativo', true).in('user_id', userIds).order('nome');
        setConsultores(data || []);
      } else if (isAdmin && !targetEscolaId) {
        const { data } = await supabase.from('profiles').select('user_id, nome').eq('ativo', true).order('nome');
        setConsultores(data || []);
      } else {
        setConsultores([]);
      }
    };
    fetchConsultores();
  }, [filterEscola, isAdmin, isFranqueado, escolaIds]);

  // Apply client-side filters
  const filteredAgendamentos = useMemo(() => {
    let result = agendamentos;
    if (filterEscola !== "all") {
      result = result.filter(a => a.escola_id === filterEscola);
    }
    if (filterConsultor !== "all") {
      result = result.filter(a => a.consultor_id === filterConsultor);
    }
    return result;
  }, [agendamentos, filterEscola, filterConsultor]);

  // Compute funnel stats from filtered data (allAgendamentos filtered by escola/consultor)
  const funnelStats = useMemo(() => {
    let base = allAgendamentos;
    if (filterEscola !== "all") {
      base = base.filter(a => a.escola_id === filterEscola);
    }
    if (filterConsultor !== "all") {
      base = base.filter(a => a.consultor_id === filterConsultor);
    }
    return computeFunnelStats(base, funnelPeriod);
  }, [allAgendamentos, filterEscola, filterConsultor, funnelPeriod]);

  function handleEdit(a: Agendamento) {
    setEditData(a);
    setFormOpen(true);
  }

  function handleStatusChange(id: string, status: Agendamento["status"], dataRetorno?: string) {
    if (status === "compareceu") {
      const ag = filteredAgendamentos.find((a) => a.id === id);
      if (ag) {
        setCompareceuAgendamento(ag);
        setCompareceuOpen(true);
      }
      return;
    }
    updateStatus(id, status, dataRetorno);
  }

  function handleDelete(id: string) {
    setDeleteId(id);
  }

  async function confirmDelete() {
    if (deleteId) {
      await deleteAgendamento(deleteId);
      setDeleteId(null);
    }
  }

  async function handleComparecimento(id: string, data: ComparecimentoData) {
    return registrarComparecimento(id, data);
  }

  const showFilters = isAdmin || isFranqueado || availableEscolas.length > 1;

  return (
    <MatricloudLayout>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">Agendamentos</h1>
            <p className="text-sm text-muted-foreground">Calendário semanal de reuniões</p>
          </div>
          <Button onClick={() => { setEditData(null); setFormOpen(true); }} className="gap-2 w-full sm:w-auto">
            <Plus className="h-4 w-4" /> Novo Agendamento
          </Button>
        </div>

        {/* Liquid Glass CTA for franqueados */}
        {!isAdmin && isFranqueado && availableEscolas.length > 1 && (
          <EscolaSelectorCTA
            escolas={availableEscolas}
            selectedId={filterEscola}
            onSelect={(id) => { setFilterEscola(id); setFilterConsultor("all"); }}
          />
        )}

        {/* Filters */}
        {showFilters && (
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                {isAdmin && (
                <div className="space-y-1 flex-1">
                  <Label className="text-xs flex items-center gap-1"><Filter className="h-3 w-3" /> Escola</Label>
                  <Select value={filterEscola} onValueChange={(v) => { setFilterEscola(v); setFilterConsultor("all"); }}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Todas as escolas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas as escolas</SelectItem>
                      {availableEscolas.map(e => (
                        <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                )}

                {(isAdmin || isFranqueado) && (
                  <div className="space-y-1 flex-1">
                    <Label className="text-xs">Consultor</Label>
                    <Select value={filterConsultor} onValueChange={setFilterConsultor}>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Todos os consultores" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos os consultores</SelectItem>
                        {consultores.map(c => (
                          <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        <RetornoAlerts
          retornos={retornosPendentes}
          onDismiss={(id) => updateAgendamento(id, { status: "compareceu", data_retorno: undefined } as any)}
        />

        <SalesFunnelCard stats={funnelStats} period={funnelPeriod} onPeriodChange={setFunnelPeriod} />

        <div className="flex min-h-[500px] flex-col gap-4 lg:flex-row">
          <div className="flex-1 lg:w-[70%]">
            <WeekCalendar
              agendamentos={filteredAgendamentos}
              weekStart={weekStart}
              onPrevWeek={() => setWeekOffset((w) => w - 1)}
              onNextWeek={() => setWeekOffset((w) => w + 1)}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onStatusChange={handleStatusChange}
              onEdit={handleEdit}
              onDelete={handleDelete}
              escolaMap={escolaMap}
            />
          </div>

          <div className="rounded-xl border border-border/50 bg-card/80 p-4 backdrop-blur-xl lg:w-[30%]">
            <DayBriefing
              date={selectedDate}
              agendamentos={filteredAgendamentos}
              onStatusChange={handleStatusChange}
              onEdit={handleEdit}
              onDelete={handleDelete}
              escolaMap={escolaMap}
            />
          </div>
        </div>
      </div>

      <AgendamentoFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={createAgendamento}
        editData={editData}
        onUpdate={updateAgendamento}
      />

      <CompareceuDialog
        open={compareceuOpen}
        onOpenChange={setCompareceuOpen}
        agendamento={compareceuAgendamento}
        onSubmit={handleComparecimento}
        escolas={escolas}
        livros={livros}
        userEscolaIds={escolaIds}
      />

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir agendamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. O agendamento será removido permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MatricloudLayout>
  );
}
