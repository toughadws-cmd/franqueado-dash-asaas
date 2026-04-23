import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface CursoLayoutConfig {
  hero: {
    titulo: string;
    subtitulo: string;
    cor_primaria: string;
  };
  sobre: {
    titulo: string;
    descricao: string;
    cards: { titulo: string; descricao: string; imagem: string }[];
    stats: { valor: number; sufixo: string; label: string }[];
  };
  jornada: {
    titulo: string;
    milestones: { mes: string; label: string; descricao: string }[];
  };
  metodo: {
    titulo: string;
    pilares: { titulo: string; descricao: string; cor: string; imagem?: string }[];
  };
  diferenciais: {
    titulo: string;
    items: { titulo: string; descricao: string; cor: string }[];
  };
  tema: {
    gradiente_bg: string;
    cor_accent: string;
    cor_text: string;
  };
}

export interface CursoLayout {
  id: string;
  curso: string;
  config: CursoLayoutConfig;
  updated_at: string;
  updated_by: string | null;
}

export function useCursoLayouts() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: layouts = [], isLoading } = useQuery({
    queryKey: ["curso_layouts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("curso_layouts")
        .select("*")
        .order("curso");
      if (error) throw error;
      return (data as unknown as CursoLayout[]) || [];
    },
  });

  const updateLayout = useMutation({
    mutationFn: async ({ curso, config }: { curso: string; config: CursoLayoutConfig }) => {
      const { error } = await supabase
        .from("curso_layouts")
        .update({ config: JSON.parse(JSON.stringify(config)), updated_at: new Date().toISOString() } as any)
        .eq("curso", curso);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["curso_layouts"] });
      toast({ title: "Layout salvo com sucesso!" });
    },
    onError: (err: Error) => {
      toast({ title: "Erro ao salvar layout", description: err.message, variant: "destructive" });
    },
  });

  const getLayoutByCurso = (curso: string) => {
    return layouts.find((l) => l.curso === curso) || null;
  };

  return { layouts, isLoading, updateLayout, getLayoutByCurso };
}
