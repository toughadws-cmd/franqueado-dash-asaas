import { useState, useEffect, useCallback, useMemo } from "react";
import { endOfDay, endOfMonth, endOfWeek, format, isWithinInterval, parseISO, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";

export interface Agendamento {
  id: string;
  consultor_id: string;
  escola_id: string | null;
  data_agendamento: string;
  horario: string;
  nome: string;
  telefone: string | null;
  idade: number | null;
  nome_responsavel: string | null;
  origem: "indicacao_aluno" | "instagram" | "google" | "visita_espontanea" | "acao_comercial";
  indicacao_aluno_nome: string | null;
  temperatura: "quente" | "morno" | "frio";
  curso: string | null;
  status: "agendado" | "compareceu" | "nao_compareceu" | "remarcado" | "retorno_venda";
  data_retorno: string | null;
  observacoes: string | null;
  followup_notas: string | null;
  preco_mensalidade_informado: number | null;
  preco_material_informado: number | null;
  taxa_matricula_informada: number | null;
  motivo_perda: string | null;
  matricula_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateAgendamentoData {
  data_agendamento: string;
  horario: string;
  nome: string;
  telefone?: string;
  idade?: number;
  nome_responsavel?: string;
  origem: Agendamento["origem"];
  indicacao_aluno_nome?: string;
  temperatura: Agendamento["temperatura"];
  observacoes?: string;
  escola_id?: string;
}

export interface ComparecimentoData {
  resultado: "matricula_feita" | "matricula_perdida" | "reagendar_retorno";
  motivo_perda?: string;
  data_retorno?: string;
  matricula_id?: string;
}

export type FunnelPeriod = "day" | "week" | "month";

const getPeriodInterval = (period: FunnelPeriod) => {
  const now = new Date();

  if (period === "day") {
    return {
      start: startOfDay(now),
      end: endOfDay(now),
    };
  }

  if (period === "month") {
    return {
      start: startOfMonth(now),
      end: endOfMonth(now),
    };
  }

  return {
    start: startOfWeek(now, { weekStartsOn: 1 }),
    end: endOfWeek(now, { weekStartsOn: 1 }),
  };
};

export const useAgendamentos = (weekStart?: string, weekEnd?: string, funnelPeriod: FunnelPeriod = "week") => {
  const { user, escolaIds } = useAuth();
  const [allAgendamentos, setAllAgendamentos] = useState<Agendamento[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAgendamentos = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      let query = supabase
        .from("agendamentos")
        .select("*")
        .order("data_agendamento")
        .order("horario");

      // Non-admin users only see agendamentos from their own schools
      if (escolaIds.length > 0) {
        query = query.in("escola_id", escolaIds);
      }

      const { data, error } = await query;

      if (error) throw error;
      setAllAgendamentos((data as unknown as Agendamento[]) || []);
    } catch (err: any) {
      toast({ title: "Erro ao carregar agendamentos", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [user, escolaIds]);

  useEffect(() => {
    fetchAgendamentos();
    const channel = supabase
      .channel("agendamentos-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "agendamentos" }, () => {
        fetchAgendamentos();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAgendamentos]);

  const agendamentos = useMemo(() => {
    if (!weekStart || !weekEnd) return allAgendamentos;

    return allAgendamentos.filter((item) => item.data_agendamento >= weekStart && item.data_agendamento <= weekEnd);
  }, [allAgendamentos, weekEnd, weekStart]);

  const createAgendamento = async (data: CreateAgendamentoData) => {
    if (!user) return { error: "Não autenticado" };
    const { error } = await supabase.from("agendamentos").insert({
      ...data,
      consultor_id: user.id,
      escola_id: data.escola_id || escolaIds[0] || null,
    } as any);
    if (error) {
      toast({ title: "Erro ao criar agendamento", description: error.message, variant: "destructive" });
      return { error };
    }
    toast({ title: "Agendamento criado com sucesso!" });
    return { error: null };
  };

  const updateAgendamento = async (id: string, data: Partial<CreateAgendamentoData & { status: Agendamento["status"]; data_retorno: string }>) => {
    const { error } = await supabase.from("agendamentos").update(data as any).eq("id", id);
    if (error) {
      toast({ title: "Erro ao atualizar agendamento", description: error.message, variant: "destructive" });
      return { error };
    }
    toast({ title: "Agendamento atualizado!" });
    return { error: null };
  };

  const updateStatus = async (id: string, status: Agendamento["status"], data_retorno?: string) => {
    const updates: any = { status };
    if (data_retorno) updates.data_retorno = data_retorno;
    return updateAgendamento(id, updates);
  };

  const deleteAgendamento = async (id: string) => {
    const { error } = await supabase.from("agendamentos").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro ao excluir agendamento", description: error.message, variant: "destructive" });
      return { error };
    }
    toast({ title: "Agendamento excluído!" });
    return { error: null };
  };

  const registrarComparecimento = async (id: string, data: ComparecimentoData) => {
    const updates: any = {
      status: "compareceu",
    };

    if (data.resultado === "matricula_feita") {
      updates.matricula_id = data.matricula_id || null;
    } else if (data.resultado === "matricula_perdida") {
      updates.motivo_perda = data.motivo_perda || null;
    } else if (data.resultado === "reagendar_retorno") {
      updates.status = "retorno_venda";
      updates.data_retorno = data.data_retorno || null;
    }

    const { error } = await supabase.from("agendamentos").update(updates).eq("id", id);
    if (error) {
      toast({ title: "Erro ao registrar comparecimento", description: error.message, variant: "destructive" });
      return { error };
    }
    toast({ title: data.resultado === "matricula_feita" ? "Matrícula lançada com sucesso!" : "Comparecimento registrado!" });
    return { error: null };
  };

  const retornosPendentes = allAgendamentos.filter(
    (a) => a.status === "retorno_venda" && a.data_retorno && a.data_retorno <= format(new Date(), "yyyy-MM-dd")
  );

  return {
    agendamentos,
    allAgendamentos,
    loading,
    fetchAgendamentos,
    createAgendamento,
    updateAgendamento,
    updateStatus,
    deleteAgendamento,
    registrarComparecimento,
    retornosPendentes,
  };
};

export function computeFunnelStats(agendamentos: Agendamento[], period: FunnelPeriod) {
  const interval = getPeriodInterval(period);
  const funnelBase = agendamentos.filter((item) => {
    const appointmentDate = parseISO(item.data_agendamento);
    return isWithinInterval(appointmentDate, interval);
  });

  const compareceram = funnelBase.filter(
    (a) => a.status === "compareceu" || a.status === "retorno_venda" || !!a.matricula_id
  ).length;
  const matriculasFechadas = funnelBase.filter((a) => !!a.matricula_id).length;
  const retornoVenda = funnelBase.filter((a) => a.status === "retorno_venda").length;
  const total = funnelBase.length;

  return {
    total,
    compareceram,
    matriculasFechadas,
    retornoVenda,
    conversaoComparecimento: total > 0 ? (compareceram / total) * 100 : 0,
    conversaoFinal: total > 0 ? (matriculasFechadas / total) * 100 : 0,
  };
}