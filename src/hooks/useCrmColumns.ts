import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface CrmColumn {
  id: string;
  nome: string;
  cor: string;
  ordem: number;
  created_at: string;
  updated_at: string;
}

export interface CreateColumnData {
  nome: string;
  cor?: string;
  ordem?: number;
}

export const useCrmColumns = () => {
  const [columns, setColumns] = useState<CrmColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchColumns = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("crm_columns")
      .select("*")
      .order("ordem", { ascending: true });

    if (error) {
      toast({ title: "Erro ao carregar colunas", description: error.message, variant: "destructive" });
    } else {
      setColumns((data as CrmColumn[]) || []);
    }
    setLoading(false);
  };

  const createColumn = async (data: CreateColumnData) => {
    const maxOrdem = columns.length > 0 ? Math.max(...columns.map((c) => c.ordem)) + 1 : 0;
    const { error } = await supabase.from("crm_columns").insert({
      nome: data.nome,
      cor: data.cor || "#6366f1",
      ordem: data.ordem ?? maxOrdem,
    });
    if (error) {
      toast({ title: "Erro ao criar coluna", description: error.message, variant: "destructive" });
      return { error };
    }
    toast({ title: "Coluna criada com sucesso!" });
    await fetchColumns();
    return { error: null };
  };

  const updateColumn = async (id: string, data: Partial<CreateColumnData>) => {
    const { error } = await supabase.from("crm_columns").update(data).eq("id", id);
    if (error) {
      toast({ title: "Erro ao atualizar coluna", description: error.message, variant: "destructive" });
      return { error };
    }
    await fetchColumns();
    return { error: null };
  };

  const deleteColumn = async (id: string) => {
    const { error } = await supabase.from("crm_columns").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro ao deletar coluna", description: error.message, variant: "destructive" });
      return { error };
    }
    toast({ title: "Coluna removida!" });
    await fetchColumns();
    return { error: null };
  };

  useEffect(() => {
    fetchColumns();
  }, []);

  return { columns, loading, fetchColumns, createColumn, updateColumn, deleteColumn };
};
