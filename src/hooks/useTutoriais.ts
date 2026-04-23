import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Tutorial {
  id: string;
  titulo: string;
  descricao: string | null;
  categoria: string;
  conteudo: string;
  video_url: string | null;
  ordem: number;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateTutorialData {
  titulo: string;
  descricao?: string;
  categoria: string;
  conteudo: string;
  video_url?: string;
  ordem?: number;
}

export function useTutoriais() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["tutoriais"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tutoriais")
        .select("*")
        .order("ordem", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as Tutorial[];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (tutorial: CreateTutorialData) => {
      const { error } = await supabase.from("tutoriais").insert(tutorial);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tutoriais"] });
      toast.success("Tutorial criado com sucesso!");
    },
    onError: () => toast.error("Erro ao criar tutorial"),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...data }: Partial<Tutorial> & { id: string }) => {
      const { error } = await supabase.from("tutoriais").update(data).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tutoriais"] });
      toast.success("Tutorial atualizado!");
    },
    onError: () => toast.error("Erro ao atualizar tutorial"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tutoriais").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tutoriais"] });
      toast.success("Tutorial excluído!");
    },
    onError: () => toast.error("Erro ao excluir tutorial"),
  });

  return {
    tutoriais: query.data ?? [],
    isLoading: query.isLoading,
    createTutorial: createMutation.mutateAsync,
    updateTutorial: updateMutation.mutateAsync,
    deleteTutorial: deleteMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
  };
}
