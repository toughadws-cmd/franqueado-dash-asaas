import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { BlogLayout } from "@/components/layout/BlogLayout";
import { useBlogMaterias, BlogMateria as BlogMateriaType } from "@/hooks/useBlogMaterias";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Newspaper } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

const CATEGORIA_COLORS: Record<string, string> = {
  comercial: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  pedagogico: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  administrativo: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  gestao: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  marketing: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300",
  tema_aberto: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
};

const CATEGORIA_LABELS: Record<string, string> = {
  comercial: "Comercial",
  pedagogico: "Pedagógico",
  administrativo: "Administrativo",
  gestao: "Gestão",
  marketing: "Marketing",
  tema_aberto: "Tema Aberto",
};

export default function BlogMateria() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { fetchMateria } = useBlogMaterias();
  const [materia, setMateria] = useState<BlogMateriaType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetchMateria(id).then(setMateria).catch(() => navigate("/blog")).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <BlogLayout>
        <div className="max-w-3xl mx-auto space-y-6">
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
        </div>
      </BlogLayout>
    );
  }

  if (!materia) return null;

  return (
    <BlogLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <Button variant="ghost" onClick={() => navigate("/blog")} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Voltar ao Blog
        </Button>

        {materia.imagem_url ? (
          <div className="rounded-lg overflow-hidden max-h-96">
            <img src={materia.imagem_url} alt={materia.titulo} className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="h-48 bg-muted rounded-lg flex items-center justify-center">
            <Newspaper className="h-16 w-16 text-muted-foreground/30" />
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className={CATEGORIA_COLORS[materia.categoria]}>
              {CATEGORIA_LABELS[materia.categoria]}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {format(new Date(materia.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
            </span>
          </div>

          <h1 className="text-3xl font-bold text-foreground">{materia.titulo}</h1>
          {materia.subtitulo && <p className="text-lg text-muted-foreground">{materia.subtitulo}</p>}
          {materia.autor_nome && <p className="text-sm text-muted-foreground">Por {materia.autor_nome}</p>}
        </div>

        <div
          className="prose prose-sm dark:prose-invert max-w-none blog-content"
          dangerouslySetInnerHTML={{ __html: materia.conteudo }}
        />
      </div>
    </BlogLayout>
  );
}
