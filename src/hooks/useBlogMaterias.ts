import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface BlogMateria {
  id: string;
  titulo: string;
  subtitulo: string | null;
  conteudo: string;
  imagem_url: string | null;
  categoria: string;
  autor_id: string;
  autor_nome: string | null;
  publicado: boolean;
  notif_titulo: string | null;
  notif_mensagem: string | null;
  created_at: string;
  updated_at: string;
}

const CATEGORIA_ROLES: Record<string, string[] | null> = {
  comercial: ["consultor", "franqueado", "admin"],
  pedagogico: ["professor", "coordenador_pedagogico", "franqueado", "admin"],
  administrativo: ["adm", "franqueado", "admin"],
  gestao: ["franqueado", "admin"],
  marketing: null,
  tema_aberto: null,
};

export function useBlogMaterias() {
  const qc = useQueryClient();

  const publishedQuery = useQuery({
    queryKey: ["blog-materias-published"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_materias")
        .select("*")
        .eq("publicado", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as BlogMateria[];
    },
  });

  const allQuery = useQuery({
    queryKey: ["blog-materias-all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_materias")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as BlogMateria[];
    },
  });

  const fetchMateria = async (id: string) => {
    const { data, error } = await supabase
      .from("blog_materias")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    return data as BlogMateria;
  };

  const createMateria = useMutation({
    mutationFn: async (materia: Partial<BlogMateria>) => {
      const { data, error } = await supabase
        .from("blog_materias")
        .insert(materia as any)
        .select()
        .single();
      if (error) throw error;
      return data as BlogMateria;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blog-materias-all"] });
      toast.success("Matéria salva!");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const updateMateria = useMutation({
    mutationFn: async ({ id, ...rest }: Partial<BlogMateria> & { id: string }) => {
      const { error } = await supabase
        .from("blog_materias")
        .update({ ...rest, updated_at: new Date().toISOString() } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blog-materias"] });
      toast.success("Matéria atualizada!");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const publishMateria = useMutation({
    mutationFn: async (materia: BlogMateria) => {
      const { error } = await supabase
        .from("blog_materias")
        .update({ publicado: true, updated_at: new Date().toISOString() } as any)
        .eq("id", materia.id);
      if (error) throw error;

      // Send push notification
      const roles = CATEGORIA_ROLES[materia.categoria];
      const body: any = {
        titulo: materia.notif_titulo || materia.titulo,
        mensagem: materia.notif_mensagem || materia.subtitulo || "Nova matéria no Blog da Firma",
        url: `/blog/${materia.id}`,
      };
      if (roles) body.roles = roles;

      await supabase.functions.invoke("send-push-notification", { body });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blog-materias"] });
      toast.success("Matéria publicada e notificação enviada!");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteMateria = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("blog_materias").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blog-materias"] });
      toast.success("Matéria excluída!");
    },
    onError: (e: any) => toast.error(e.message),
  });

  return {
    published: publishedQuery.data || [],
    all: allQuery.data || [],
    loading: publishedQuery.isLoading,
    loadingAll: allQuery.isLoading,
    fetchMateria,
    createMateria,
    updateMateria,
    publishMateria,
    deleteMateria,
  };
}
