import { useState } from "react";
import { useTutoriais, type CreateTutorialData, type Tutorial } from "@/hooks/useTutoriais";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  Plus,
  Search,
  Pencil,
  Trash2,
  LayoutDashboard,
  Users,
  DollarSign,
  BookOpen,
  Target,
  HelpCircle,
  Play,
  ArrowLeft,
} from "lucide-react";

const CATEGORIAS = [
  { value: "geral", label: "Geral", icon: HelpCircle },
  { value: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { value: "matriculas", label: "Matrículas", icon: Users },
  { value: "financeiro", label: "Financeiro", icon: DollarSign },
  { value: "pedagogico", label: "Pedagógico", icon: BookOpen },
  { value: "crm", label: "CRM", icon: Target },
];

function getVimeoEmbedUrl(url: string): string | null {
  const match = url.match(/vimeo\.com\/(\d+)/);
  return match ? `https://player.vimeo.com/video/${match[1]}` : null;
}

export default function Tutoriais() {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { tutoriais, isLoading, createTutorial, updateTutorial, deleteTutorial, isCreating, isUpdating } = useTutoriais();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Tutorial | null>(null);

  const [form, setForm] = useState<CreateTutorialData & { ordem: number }>({
    titulo: "",
    descricao: "",
    categoria: "geral",
    conteudo: "",
    video_url: "",
    ordem: 0,
  });

  const visibleTutoriais = tutoriais.filter((t) => {
    if (!isAdmin && !t.ativo) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return t.titulo.toLowerCase().includes(q) || t.descricao?.toLowerCase().includes(q);
  });

  const grouped = CATEGORIAS.map((cat) => ({
    ...cat,
    items: visibleTutoriais.filter((t) => t.categoria === cat.value),
  })).filter((g) => g.items.length > 0);

  const openNew = () => {
    setEditing(null);
    setForm({ titulo: "", descricao: "", categoria: "geral", conteudo: "", video_url: "", ordem: 0 });
    setDialogOpen(true);
  };

  const openEdit = (t: Tutorial) => {
    setEditing(t);
    setForm({
      titulo: t.titulo,
      descricao: t.descricao ?? "",
      categoria: t.categoria,
      conteudo: t.conteudo,
      video_url: t.video_url ?? "",
      ordem: t.ordem,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.titulo.trim()) return;
    const payload = {
      ...form,
      video_url: form.video_url?.trim() || undefined,
      conteudo: form.conteudo?.trim() || "",
    };
    if (editing) {
      await updateTutorial({ id: editing.id, ...payload });
    } else {
      await createTutorial(payload);
    }
    setDialogOpen(false);
  };

  const handleToggleAtivo = async (t: Tutorial) => {
    await updateTutorial({ id: t.id, ativo: !t.ativo });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir este tutorial?")) return;
    await deleteTutorial(id);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-border/50 bg-background/70 px-6 backdrop-blur-2xl">
        <Button variant="ghost" size="sm" onClick={() => navigate("/")} className="gap-1.5 text-muted-foreground">
          <ArrowLeft className="h-4 w-4" />
          Voltar ao Hub
        </Button>
      </header>
      <div className="mx-auto max-w-5xl px-6 py-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <GraduationCap className="h-6 w-6 text-primary" />
            Tutoriais
          </h1>
          <p className="text-sm text-muted-foreground">Cursos em vídeo organizados por módulo</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar aula..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 w-64"
            />
          </div>
          {isAdmin && (
            <Button onClick={openNew} className="gap-2">
              <Plus className="h-4 w-4" /> Nova Aula
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed p-12 text-center">
          <GraduationCap className="mb-3 h-10 w-10 text-muted-foreground/50" />
          <p className="text-muted-foreground">Nenhuma aula encontrada</p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => {
            const Icon = group.icon;
            return (
              <div key={group.value} className="space-y-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <Icon className="h-4 w-4" />
                  Módulo: {group.label}
                  <Badge variant="outline" className="ml-1 text-[10px]">{group.items.length} aulas</Badge>
                </h2>
                <Accordion type="multiple" className="space-y-2">
                  {group.items.map((t) => {
                    const embedUrl = t.video_url ? getVimeoEmbedUrl(t.video_url) : null;
                    return (
                      <AccordionItem
                        key={t.id}
                        value={t.id}
                        className="rounded-xl border bg-card px-4 data-[state=open]:shadow-sm"
                      >
                        <AccordionTrigger className="hover:no-underline py-4">
                          <div className="flex flex-1 items-center gap-3 text-left">
                            {t.video_url ? (
                              <Play className="h-4 w-4 shrink-0 text-primary" />
                            ) : (
                              <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            <span className="font-medium text-card-foreground">{t.titulo}</span>
                            {!t.ativo && (
                              <Badge variant="secondary" className="text-xs">Inativo</Badge>
                            )}
                          </div>
                          {isAdmin && (
                            <div className="flex items-center gap-1 mr-2" onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(t)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(t.id)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </AccordionTrigger>
                        <AccordionContent className="pb-4">
                          {embedUrl && (
                            <div className="mb-4 aspect-video w-full overflow-hidden rounded-lg">
                              <iframe
                                src={embedUrl}
                                className="h-full w-full"
                                allow="autoplay; fullscreen; picture-in-picture"
                                allowFullScreen
                                title={t.titulo}
                              />
                            </div>
                          )}
                          {t.descricao && (
                            <p className="mb-3 text-sm text-muted-foreground">{t.descricao}</p>
                          )}
                          {t.conteudo && (
                            <div
                              className="prose prose-sm dark:prose-invert max-w-none text-card-foreground"
                              dangerouslySetInnerHTML={{ __html: t.conteudo }}
                            />
                          )}
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              </div>
            );
          })}
        </div>
      )}

      {/* Dialog de criação/edição */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Aula" : "Nova Aula"}</DialogTitle>
            <DialogDescription>
              {editing ? "Atualize as informações da aula." : "Preencha os campos para criar uma nova aula."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Título *</Label>
                <Input
                  value={form.titulo}
                  onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
                  placeholder="Ex: Como registrar uma matrícula"
                />
              </div>
              <div className="space-y-2">
                <Label>Módulo</Label>
                <Select value={form.categoria} onValueChange={(v) => setForm((f) => ({ ...f, categoria: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIAS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>URL do Vimeo</Label>
              <Input
                value={form.video_url}
                onChange={(e) => setForm((f) => ({ ...f, video_url: e.target.value }))}
                placeholder="https://vimeo.com/123456789"
              />
              <p className="text-xs text-muted-foreground">Cole o link do vídeo no Vimeo</p>
            </div>

            <div className="space-y-2">
              <Label>Descrição curta</Label>
              <Input
                value={form.descricao}
                onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
                placeholder="Resumo da aula"
              />
            </div>

            <div className="space-y-2">
              <Label>Conteúdo complementar</Label>
              <Textarea
                value={form.conteudo}
                onChange={(e) => setForm((f) => ({ ...f, conteudo: e.target.value }))}
                placeholder="Anotações, links ou instruções adicionais..."
                rows={4}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Ordem de exibição</Label>
                <Input
                  type="number"
                  value={form.ordem}
                  onChange={(e) => setForm((f) => ({ ...f, ordem: Number(e.target.value) }))}
                />
              </div>
              {editing && (
                <div className="flex items-end gap-2 pb-1">
                  <Switch checked={editing.ativo} onCheckedChange={() => handleToggleAtivo(editing)} />
                  <Label className="text-sm">{editing.ativo ? "Ativo" : "Inativo"}</Label>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave} disabled={isCreating || isUpdating || !form.titulo.trim()}>
              {editing ? "Salvar" : "Criar Aula"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}
