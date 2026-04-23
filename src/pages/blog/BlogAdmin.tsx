import { useNavigate } from "react-router-dom";
import { BlogLayout } from "@/components/layout/BlogLayout";
import { useBlogMaterias } from "@/hooks/useBlogMaterias";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Plus, Pencil, Trash2, Send, Eye, Newspaper } from "lucide-react";
import { toast } from "sonner";

const CATEGORIA_LABELS: Record<string, string> = {
  comercial: "Comercial",
  pedagogico: "Pedagógico",
  administrativo: "Administrativo",
  gestao: "Gestão",
  marketing: "Marketing",
  tema_aberto: "Tema Aberto",
};

const CATEGORIA_COLORS: Record<string, string> = {
  comercial: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  pedagogico: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  administrativo: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  gestao: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  marketing: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300",
  tema_aberto: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
};

export default function BlogAdmin() {
  const navigate = useNavigate();
  const { all, loadingAll, publishMateria, deleteMateria } = useBlogMaterias();

  const handlePublish = async (materia: any) => {
    if (!confirm("Publicar esta matéria e enviar notificação push?")) return;
    publishMateria.mutate(materia);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir esta matéria?")) return;
    deleteMateria.mutate(id);
  };

  return (
    <BlogLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <Newspaper className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold text-foreground">Gerenciar Blog</h1>
          </div>
          <Button onClick={() => navigate("/blog/admin/novo")}>
            <Plus className="h-4 w-4 mr-2" /> Nova Matéria
          </Button>
        </div>

        <Card>
          <CardHeader><CardTitle>Matérias</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Título</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {all.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium max-w-[200px] truncate">{m.titulo}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={CATEGORIA_COLORS[m.categoria]}>
                        {CATEGORIA_LABELS[m.categoria]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {m.publicado ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Publicado</Badge>
                      ) : (
                        <Badge variant="secondary">Rascunho</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(m.created_at), "dd/MM/yyyy", { locale: ptBR })}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <Button variant="ghost" size="icon" onClick={() => navigate(`/blog/${m.id}`)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => navigate(`/blog/admin/${m.id}/editar`)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {!m.publicado && (
                          <Button variant="ghost" size="icon" onClick={() => handlePublish(m)} disabled={publishMateria.isPending}>
                            <Send className="h-4 w-4 text-primary" />
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(m.id)} disabled={deleteMateria.isPending}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {all.length === 0 && !loadingAll && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      Nenhuma matéria criada ainda
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </BlogLayout>
  );
}
