import { useState, useEffect, useRef, RefObject } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BlogLayout } from "@/components/layout/BlogLayout";
import { useBlogMaterias, BlogMateria } from "@/hooks/useBlogMaterias";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RichTextEditor } from "@/components/contratos/RichTextEditor";
import { BlogTemplateSelector, BlogTemplate } from "@/components/blog/BlogTemplateSelector";
import { BlogPreviewDialog } from "@/components/blog/BlogPreviewDialog";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Upload, Bell, Send, Save, Loader2, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const CATEGORIAS = [
  { value: "comercial", label: "Comercial", color: "bg-blue-500" },
  { value: "pedagogico", label: "Pedagógico", color: "bg-emerald-500" },
  { value: "administrativo", label: "Administrativo", color: "bg-amber-500" },
  { value: "gestao", label: "Gestão", color: "bg-violet-500" },
  { value: "marketing", label: "Marketing", color: "bg-fuchsia-500" },
  { value: "tema_aberto", label: "Tema Aberto", color: "bg-teal-500" },
];

export default function BlogEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { fetchMateria, createMateria, updateMateria, publishMateria } = useBlogMaterias();

  const [templateChosen, setTemplateChosen] = useState(!!id);
  const [titulo, setTitulo] = useState("");
  const [subtitulo, setSubtitulo] = useState("");
  const [conteudo, setConteudo] = useState("");
  const [categoria, setCategoria] = useState("comercial");
  const [imagemUrl, setImagemUrl] = useState("");
  const [notifTitulo, setNotifTitulo] = useState("");
  const [notifMensagem, setNotifMensagem] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState<BlogMateria | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const notifTituloRef = useRef<HTMLInputElement>(null);
  const notifMensagemRef = useRef<HTMLTextAreaElement>(null);

  const insertAtCursor = (ref: RefObject<HTMLInputElement | HTMLTextAreaElement>, setter: React.Dispatch<React.SetStateAction<string>>, text: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? 0;
    const end = el?.selectionEnd ?? 0;
    setter((prev) => {
      const newVal = prev.slice(0, start) + text + prev.slice(end);
      requestAnimationFrame(() => {
        if (el) {
          el.focus();
          const pos = start + text.length;
          el.setSelectionRange(pos, pos);
        }
      });
      return newVal;
    });
  };

  useEffect(() => {
    if (id) {
      fetchMateria(id).then((m) => {
        setExisting(m);
        setTitulo(m.titulo);
        setSubtitulo(m.subtitulo || "");
        setConteudo(m.conteudo);
        setCategoria(m.categoria);
        setImagemUrl(m.imagem_url || "");
        setNotifTitulo(m.notif_titulo || m.titulo);
        setNotifMensagem(m.notif_mensagem || m.subtitulo || "");
      }).catch(() => navigate("/blog/admin"));
    }
  }, [id]);

  useEffect(() => {
    if (!existing) {
      setNotifTitulo(titulo);
      setNotifMensagem(subtitulo);
    }
  }, [titulo, subtitulo, existing]);

  const handleTemplateSelect = (template: BlogTemplate | null) => {
    if (template) {
      setTitulo(template.titulo);
      setSubtitulo(template.subtitulo);
      setConteudo(template.conteudo);
      setImagemUrl(template.imagemUrl);
    }
    setTemplateChosen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `blog/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("marketing").upload(path, file);
    if (error) { toast.error("Erro ao enviar imagem"); setUploading(false); return; }
    const { data: urlData } = supabase.storage.from("marketing").getPublicUrl(path);
    setImagemUrl(urlData.publicUrl);
    setUploading(false);
  };

  const handleSave = async (publish = false) => {
    if (!titulo.trim()) { toast.error("Título obrigatório"); return; }
    if (!conteudo.trim()) { toast.error("Conteúdo obrigatório"); return; }
    setSaving(true);
    try {
      if (existing) {
        await updateMateria.mutateAsync({
          id: existing.id, titulo, subtitulo: subtitulo || null, conteudo, categoria,
          imagem_url: imagemUrl || null, notif_titulo: notifTitulo || null, notif_mensagem: notifMensagem || null,
        });
        if (publish && !existing.publicado) {
          await publishMateria.mutateAsync({
            ...existing, titulo, subtitulo, conteudo, categoria,
            imagem_url: imagemUrl, notif_titulo: notifTitulo, notif_mensagem: notifMensagem,
          });
        }
      } else {
        const created = await createMateria.mutateAsync({
          titulo, subtitulo: subtitulo || null, conteudo, categoria,
          imagem_url: imagemUrl || null, autor_id: user!.id, autor_nome: profile?.nome || null,
          notif_titulo: notifTitulo || null, notif_mensagem: notifMensagem || null, publicado: false,
        });
        if (publish && created) {
          await publishMateria.mutateAsync(created as BlogMateria);
        }
      }
      navigate("/blog/admin");
    } catch { /* handled by mutation */ } finally { setSaving(false); }
  };

  // Template selection screen
  if (!templateChosen) {
    return (
      <BlogLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <Button variant="ghost" onClick={() => navigate("/blog/admin")} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Voltar
          </Button>
          <BlogTemplateSelector onSelect={handleTemplateSelect} />
        </div>
      </BlogLayout>
    );
  }

  return (
    <BlogLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate("/blog/admin")} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Voltar
          </Button>
          <Button variant="outline" onClick={() => setPreviewOpen(true)} className="gap-2">
            <Eye className="h-4 w-4" /> Preview
          </Button>
        </div>

        <h1 className="text-2xl font-bold text-foreground">
          {id ? "Editar Matéria" : "Nova Matéria"}
        </h1>

        <Card>
          <CardHeader><CardTitle>Conteúdo</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Título *</Label>
              <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título da matéria" />
            </div>
            <div>
              <Label>Subtítulo</Label>
              <Input value={subtitulo} onChange={(e) => setSubtitulo(e.target.value)} placeholder="Breve descrição" />
            </div>
            <div>
              <Label>Categoria *</Label>
              <Select value={categoria} onValueChange={setCategoria}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIAS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      <div className="flex items-center gap-2">
                        <div className={`h-2.5 w-2.5 rounded-full ${c.color}`} />
                        {c.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Imagem de capa</Label>
              <div className="flex items-center gap-3 mt-1">
                <Button variant="outline" size="sm" asChild disabled={uploading}>
                  <label className="cursor-pointer">
                    {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    {uploading ? "Enviando..." : "Upload"}
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  </label>
                </Button>
                {imagemUrl && (
                  <img src={imagemUrl} alt="Preview" className="h-16 w-24 object-cover rounded" />
                )}
              </div>
            </div>
            <div>
              <Label>Conteúdo *</Label>
              <div className="mt-1">
                <RichTextEditor content={conteudo} onChange={setConteudo} enableImageUpload />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" /> Notificação Push
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Ao publicar, a notificação será enviada automaticamente para os usuários da categoria selecionada.
            </p>
            <div>
              <Label>Título da notificação</Label>
              <Input ref={notifTituloRef} value={notifTitulo} onChange={(e) => setNotifTitulo(e.target.value)} placeholder="Título do push" />
              <div className="flex gap-1.5 mt-1.5 flex-wrap">
                {[{ label: "Nome", value: "{{nome}}" }, { label: "Escola", value: "{{escola}}" }, { label: "Email", value: "{{email}}" }].map((p) => (
                  <Badge key={p.value} variant="outline" className="cursor-pointer text-xs hover:bg-primary/10" onClick={() => insertAtCursor(notifTituloRef, setNotifTitulo, p.value)}>
                    {p.label}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <Label>Mensagem da notificação</Label>
              <Textarea ref={notifMensagemRef} value={notifMensagem} onChange={(e) => setNotifMensagem(e.target.value)} placeholder="Mensagem do push" rows={2} />
              <div className="flex gap-1.5 mt-1.5 flex-wrap">
                {[{ label: "Nome", value: "{{nome}}" }, { label: "Escola", value: "{{escola}}" }, { label: "Email", value: "{{email}}" }].map((p) => (
                  <Badge key={p.value} variant="outline" className="cursor-pointer text-xs hover:bg-primary/10" onClick={() => insertAtCursor(notifMensagemRef, setNotifMensagem, p.value)}>
                    {p.label}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="border rounded-lg p-4 bg-muted/50">
              <p className="text-xs text-muted-foreground mb-2 font-medium">Preview da notificação</p>
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <Bell className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-foreground truncate">{notifTitulo || "Título"}</p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{notifMensagem || "Mensagem"}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center gap-3 justify-end pb-8">
          <Button variant="outline" onClick={() => handleSave(false)} disabled={saving}>
            <Save className="h-4 w-4 mr-2" /> Salvar Rascunho
          </Button>
          <Button onClick={() => handleSave(true)} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
            Publicar
          </Button>
        </div>
      </div>

      <BlogPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        titulo={titulo}
        subtitulo={subtitulo}
        conteudo={conteudo}
        categoria={categoria}
        imagemUrl={imagemUrl}
        autorNome={profile?.nome}
      />
    </BlogLayout>
  );
}
