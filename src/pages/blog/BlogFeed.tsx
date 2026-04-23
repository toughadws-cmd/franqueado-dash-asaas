import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BlogLayout } from "@/components/layout/BlogLayout";
import { useBlogMaterias } from "@/hooks/useBlogMaterias";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useAuth } from "@/contexts/AuthContext";
import { Plus, Newspaper } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const CATEGORIAS = [
  { value: "all", label: "Todas" },
  { value: "comercial", label: "Comercial" },
  { value: "pedagogico", label: "Pedagógico" },
  { value: "administrativo", label: "Administrativo" },
  { value: "gestao", label: "Gestão" },
  { value: "marketing", label: "Marketing" },
  { value: "tema_aberto", label: "Tema Aberto" },
];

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

export default function BlogFeed() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { published, loading } = useBlogMaterias();
  const [categoria, setCategoria] = useState("all");

  const filtered = categoria === "all" ? published : published.filter((m) => m.categoria === categoria);

  return (
    <BlogLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <Newspaper className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-foreground">Blog da Firma</h1>
          </div>
          <div className="flex items-center gap-3">
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIAS.map((c) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isAdmin && (
              <Button onClick={() => navigate("/blog/admin")}>
                <Plus className="h-4 w-4 mr-2" /> Gerenciar
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}><CardContent className="p-0"><Skeleton className="h-48 w-full rounded-t-lg" /><div className="p-4 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-full" /></div></CardContent></Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Newspaper className="h-12 w-12 mx-auto mb-4 opacity-40" />
            <p className="text-lg font-medium">Nenhuma matéria encontrada</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((materia) => (
              <Card
                key={materia.id}
                className="cursor-pointer hover:shadow-lg transition-all overflow-hidden group"
                onClick={() => navigate(`/blog/${materia.id}`)}
              >
                <CardContent className="p-0">
                  {materia.imagem_url ? (
                    <div className="h-48 overflow-hidden">
                      <img
                        src={materia.imagem_url}
                        alt={materia.titulo}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  ) : (
                    <div className="h-48 bg-muted flex items-center justify-center">
                      <Newspaper className="h-12 w-12 text-muted-foreground/30" />
                    </div>
                  )}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className={CATEGORIA_COLORS[materia.categoria]}>
                        {CATEGORIA_LABELS[materia.categoria]}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(materia.created_at), "dd MMM yyyy", { locale: ptBR })}
                      </span>
                    </div>
                    <h3 className="font-semibold text-foreground line-clamp-2">{materia.titulo}</h3>
                    {materia.subtitulo && (
                      <p className="text-sm text-muted-foreground line-clamp-2">{materia.subtitulo}</p>
                    )}
                    {materia.autor_nome && (
                      <p className="text-xs text-muted-foreground">Por {materia.autor_nome}</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </BlogLayout>
  );
}
