import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

export interface CrmLead {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  escola_id: string | null;
  coluna_id: string;
  responsavel_id: string | null;
  origem: string | null;
  observacoes: string | null;
  valor_estimado: number | null;
  data_followup: string | null;
  tags: string[];
  ordem: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CreateLeadData {
  nome: string;
  telefone?: string;
  email?: string;
  escola_id?: string;
  coluna_id: string;
  responsavel_id?: string;
  origem?: string;
  observacoes?: string;
  valor_estimado?: number;
  data_followup?: string;
  tags?: string[];
}

export const useCrmLeads = () => {
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { escolaIds } = useAuth();

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("crm_leads")
      .select("*")
      .order("ordem", { ascending: true });

    // Non-admin users only see leads from their own schools
    if (escolaIds.length > 0) {
      query = query.in("escola_id", escolaIds);
    }

    const { data, error } = await query;

    if (error) {
      toast({ title: "Erro ao carregar leads", description: error.message, variant: "destructive" });
    } else {
      setLeads((data as CrmLead[]) || []);
    }
    setLoading(false);
  }, [escolaIds]);

  const createLead = async (data: CreateLeadData) => {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return { error: { message: "Não autenticado" } };

    // Get max ordem for target column
    const colLeads = leads.filter((l) => l.coluna_id === data.coluna_id);
    const maxOrdem = colLeads.length > 0 ? Math.max(...colLeads.map((l) => l.ordem)) + 1 : 0;

    const { error } = await supabase.from("crm_leads").insert({
      nome: data.nome,
      telefone: data.telefone || null,
      email: data.email || null,
      escola_id: data.escola_id || null,
      coluna_id: data.coluna_id,
      responsavel_id: data.responsavel_id || null,
      origem: data.origem || "manual",
      observacoes: data.observacoes || null,
      valor_estimado: data.valor_estimado || null,
      data_followup: data.data_followup || null,
      tags: data.tags || [],
      ordem: maxOrdem,
      created_by: user.id,
    });

    if (error) {
      toast({ title: "Erro ao criar lead", description: error.message, variant: "destructive" });
      return { error };
    }
    toast({ title: "Lead criado com sucesso!" });
    await fetchLeads();
    return { error: null };
  };

  const updateLead = async (id: string, data: Partial<CreateLeadData>) => {
    const { error } = await supabase.from("crm_leads").update(data).eq("id", id);
    if (error) {
      toast({ title: "Erro ao atualizar lead", description: error.message, variant: "destructive" });
      return { error };
    }
    await fetchLeads();
    return { error: null };
  };

  const moveLead = async (leadId: string, newColunaId: string, newOrdem: number) => {
    const { error } = await supabase
      .from("crm_leads")
      .update({ coluna_id: newColunaId, ordem: newOrdem })
      .eq("id", leadId);

    if (error) {
      toast({ title: "Erro ao mover lead", description: error.message, variant: "destructive" });
      return { error };
    }
    await fetchLeads();
    return { error: null };
  };

  const deleteLead = async (id: string) => {
    const { error } = await supabase.from("crm_leads").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro ao deletar lead", description: error.message, variant: "destructive" });
      return { error };
    }
    toast({ title: "Lead removido!" });
    await fetchLeads();
    return { error: null };
  };

  useEffect(() => {
    fetchLeads();

    const channel = supabase
      .channel("crm_leads_realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "crm_leads" }, () => {
        fetchLeads();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchLeads]);

  return { leads, loading, fetchLeads, createLead, updateLead, moveLead, deleteLead };
};
