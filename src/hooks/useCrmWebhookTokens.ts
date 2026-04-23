import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

export interface CrmWebhookToken {
  id: string;
  escola_id: string;
  token: string;
  nome: string | null;
  ativo: boolean;
  is_admin: boolean;
  created_by: string;
  created_at: string;
}

export const useCrmWebhookTokens = () => {
  const [tokens, setTokens] = useState<CrmWebhookToken[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { user } = useAuth();

  const fetchTokens = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("crm_webhook_tokens")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching tokens:", error);
    } else {
      setTokens((data as CrmWebhookToken[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTokens();
  }, []);

  const createToken = async (escolaId: string, nome: string, isAdmin = false) => {
    if (!user) return { error: { message: "Não autenticado" } };

    const { error } = await supabase
      .from("crm_webhook_tokens")
      .insert({ escola_id: escolaId, nome, created_by: user.id, is_admin: isAdmin } as any);

    if (error) {
      toast({ title: "Erro ao criar token", description: error.message, variant: "destructive" });
      return { error };
    }

    toast({ title: "Token criado com sucesso!" });
    await fetchTokens();
    return { error: null };
  };

  const toggleToken = async (id: string, ativo: boolean) => {
    const { error } = await supabase
      .from("crm_webhook_tokens")
      .update({ ativo })
      .eq("id", id);

    if (error) {
      toast({ title: "Erro ao atualizar token", variant: "destructive" });
      return;
    }
    await fetchTokens();
  };

  const deleteToken = async (id: string) => {
    const { error } = await supabase
      .from("crm_webhook_tokens")
      .delete()
      .eq("id", id);

    if (error) {
      toast({ title: "Erro ao deletar token", variant: "destructive" });
      return;
    }
    toast({ title: "Token removido" });
    await fetchTokens();
  };

  return { tokens, loading, createToken, toggleToken, deleteToken };
};
