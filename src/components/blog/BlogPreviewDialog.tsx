import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Newspaper } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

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

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titulo: string;
  subtitulo: string;
  conteudo: string;
  categoria: string;
  imagemUrl: string;
  autorNome?: string;
}

export function BlogPreviewDialog({ open, onOpenChange, titulo, subtitulo, conteudo, categoria, imagemUrl, autorNome }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Preview da Matéria</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {imagemUrl ? (
            <div className="rounded-lg overflow-hidden max-h-72">
              <img src={imagemUrl} alt={titulo} className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="h-36 bg-muted rounded-lg flex items-center justify-center">
              <Newspaper className="h-12 w-12 text-muted-foreground/30" />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className={CATEGORIA_COLORS[categoria]}>
                {CATEGORIA_LABELS[categoria] || categoria}
              </Badge>
              <span className="text-sm text-muted-foreground">
                {format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-foreground">{titulo || "Sem título"}</h1>
            {subtitulo && <p className="text-base text-muted-foreground">{subtitulo}</p>}
            {autorNome && <p className="text-sm text-muted-foreground">Por {autorNome}</p>}
          </div>

          <div
            className="prose prose-sm dark:prose-invert max-w-none blog-content"
            dangerouslySetInnerHTML={{ __html: conteudo || "<p>Sem conteúdo</p>" }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
