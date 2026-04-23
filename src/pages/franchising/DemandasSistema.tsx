import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, ClipboardList, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type Demanda = {
  id: string;
  titulo: string;
  descricao: string | null;
  prioridade: string;
  concluida: boolean;
  concluida_em: string | null;
  criado_por: string | null;
  created_at: string;
  resposta_conclusao: string | null;
  devolutiva: string | null;
  profiles: { nome: string } | null;
};

const PRIORIDADE_CONFIG: Record<string, { label: string; className: string }> = {
  alta: { label: "Alta", className: "bg-destructive/15 text-destructive border-destructive/30" },
  media: { label: "Média", className: "bg-amber-500/15 text-amber-600 border-amber-500/30 dark:text-amber-400" },
  baixa: { label: "Baixa", className: "bg-muted text-muted-foreground border-border" },
};

export default function DemandasSistema() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [filtro, setFiltro] = useState<"pendentes" | "concluidas" | "todas">("pendentes");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [prioridade, setPrioridade] = useState("media");

  // Conclusion dialog state
  const [conclusaoDialogOpen, setConclusaoDialogOpen] = useState(false);
  const [conclusaoText, setConclusaoText] = useState("");
  const [demandaConcluindo, setDemandaConcluindo] = useState<Demanda | null>(null);

  // Devolutiva dialog state
  const [devolutivaDialogOpen, setDevolutivaDialogOpen] = useState(false);
  const [devolutivaText, setDevolutivaText] = useState("");
  const [demandaDevolvendo, setDemandaDevolvendo] = useState<Demanda | null>(null);

  const { data: demandas = [], isLoading } = useQuery({
    queryKey: ["demandas-sistema"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demandas_sistema")
        .select("*, profiles:criado_por(nome)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Demanda[];
    },
  });

  const filtered = demandas.filter((d) => {
    if (filtro === "pendentes") return !d.concluida;
    if (filtro === "concluidas") return d.concluida;
    return true;
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, concluida, resposta_conclusao, devolutiva }: { id: string; concluida: boolean; resposta_conclusao?: string | null; devolutiva?: string | null }) => {
      const updatePayload: Record<string, unknown> = {
        concluida,
        concluida_em: concluida ? new Date().toISOString() : null,
      };
      if (concluida) {
        updatePayload.resposta_conclusao = resposta_conclusao ?? null;
        updatePayload.devolutiva = null;
      } else {
        updatePayload.devolutiva = devolutiva ?? null;
      }
      const { error } = await supabase
        .from("demandas_sistema")
        .update(updatePayload)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["demandas-sistema"] });
      const demanda = demandas.find((d) => d.id === variables.id);
      if (variables.concluida) {
        toast.success(`Demanda concluída: ${demanda?.titulo ?? ""}`, {
          description: variables.resposta_conclusao || undefined,
        });
      } else if (variables.devolutiva) {
        toast.warning(`Demanda devolvida: ${demanda?.titulo ?? ""}`, {
          description: variables.devolutiva,
        });
      }
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("demandas_sistema").insert({
        titulo,
        descricao: descricao || null,
        prioridade,
        criado_por: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["demandas-sistema"] });
      toast.success("Demanda criada!");
      setTitulo("");
      setDescricao("");
      setPrioridade("media");
      setDialogOpen(false);
    },
    onError: () => toast.error("Erro ao criar demanda"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("demandas_sistema").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["demandas-sistema"] });
      toast.success("Demanda excluída");
    },
  });

  const handleCheckboxChange = (demanda: Demanda, checked: boolean) => {
    if (checked) {
      setDemandaConcluindo(demanda);
      setConclusaoText("");
      setConclusaoDialogOpen(true);
    } else {
      setDemandaDevolvendo(demanda);
      setDevolutivaText("");
      setDevolutivaDialogOpen(true);
    }
  };

  const handleConfirmConclusao = () => {
    if (!demandaConcluindo || !conclusaoText.trim()) return;
    toggleMutation.mutate({
      id: demandaConcluindo.id,
      concluida: true,
      resposta_conclusao: conclusaoText.trim(),
    });
    setConclusaoDialogOpen(false);
    setDemandaConcluindo(null);
    setConclusaoText("");
  };

  const handleConfirmDevolutiva = () => {
    if (!demandaDevolvendo || !devolutivaText.trim()) return;
    toggleMutation.mutate({
      id: demandaDevolvendo.id,
      concluida: false,
      devolutiva: devolutivaText.trim(),
    });
    setDevolutivaDialogOpen(false);
    setDemandaDevolvendo(null);
    setDevolutivaText("");
  };

  const pendentes = demandas.filter((d) => !d.concluida).length;
  const concluidas = demandas.filter((d) => d.concluida).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <ClipboardList className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Demandas Sistema</h1>
            <p className="text-sm text-muted-foreground">
              {pendentes} pendente{pendentes !== 1 ? "s" : ""} · {concluidas} concluída{concluidas !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Nova Demanda
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova Demanda</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Título *</Label>
                <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex: Adicionar filtro por data no relatório" />
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Detalhes opcionais..." rows={3} />
              </div>
              <div className="space-y-2">
                <Label>Prioridade</Label>
                <Select value={prioridade} onValueChange={setPrioridade}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="baixa">Baixa</SelectItem>
                    <SelectItem value="media">Média</SelectItem>
                    <SelectItem value="alta">Alta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancelar</Button>
              </DialogClose>
              <Button onClick={() => createMutation.mutate()} disabled={!titulo.trim() || createMutation.isPending}>
                Criar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs value={filtro} onValueChange={(v) => setFiltro(v as typeof filtro)}>
        <TabsList>
          <TabsTrigger value="pendentes">Pendentes</TabsTrigger>
          <TabsTrigger value="concluidas">Concluídas</TabsTrigger>
          <TabsTrigger value="todas">Todas</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-12 text-center">
          <ClipboardList className="mb-3 h-10 w-10 text-muted-foreground/40" />
          <p className="text-muted-foreground">Nenhuma demanda {filtro === "pendentes" ? "pendente" : filtro === "concluidas" ? "concluída" : ""}</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((d) => {
            const cfg = PRIORIDADE_CONFIG[d.prioridade] ?? PRIORIDADE_CONFIG.media;
            const criadorNome = d.profiles?.nome;
            return (
              <Card
                key={d.id}
                className={`flex items-start gap-3 p-4 transition-colors ${d.concluida ? "opacity-60" : ""}`}
              >
                <Checkbox
                  checked={d.concluida}
                  onCheckedChange={(checked) => handleCheckboxChange(d, !!checked)}
                  className="mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-sm font-medium ${d.concluida ? "line-through text-muted-foreground" : "text-foreground"}`}>
                      {d.titulo}
                    </span>
                    <Badge variant="outline" className={cfg.className}>
                      {cfg.label}
                    </Badge>
                    {criadorNome && (
                      <Badge variant="secondary" className="gap-1 text-[11px]">
                        <User className="h-3 w-3" />
                        {criadorNome}
                      </Badge>
                    )}
                  </div>
                  {d.descricao && (
                    <p className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap">{d.descricao}</p>
                  )}
                  {d.concluida && d.resposta_conclusao && (
                    <p className="mt-1 text-xs text-primary/80 italic">
                      ✅ {d.resposta_conclusao}
                    </p>
                  )}
                  {!d.concluida && d.devolutiva && (
                    <p className="mt-1 text-xs text-amber-600 dark:text-amber-400 italic">
                      ↩️ Devolutiva: {d.devolutiva}
                    </p>
                  )}
                  {!d.concluida && d.resposta_conclusao && (
                    <p className="mt-1 text-xs text-muted-foreground/70 italic">
                      Resposta anterior: {d.resposta_conclusao}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-muted-foreground/60">
                    {format(new Date(d.created_at), "dd/MM/yyyy", { locale: ptBR })}
                    {d.concluida && d.concluida_em && (
                      <> · Concluída em {format(new Date(d.concluida_em), "dd/MM/yyyy", { locale: ptBR })}</>
                    )}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground/60 hover:text-destructive"
                  onClick={() => deleteMutation.mutate(d.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      {/* Conclusion dialog */}
      <Dialog open={conclusaoDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setConclusaoDialogOpen(false);
          setDemandaConcluindo(null);
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Concluir Demanda</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{demandaConcluindo?.titulo}</strong>
            </p>
            <div className="space-y-2">
              <Label>O que foi concluído? *</Label>
              <Textarea
                value={conclusaoText}
                onChange={(e) => setConclusaoText(e.target.value)}
                placeholder="Descreva o que foi feito..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConclusaoDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmConclusao}
              disabled={!conclusaoText.trim() || toggleMutation.isPending}
            >
              Confirmar Conclusão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Devolutiva dialog */}
      <Dialog open={devolutivaDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setDevolutivaDialogOpen(false);
          setDemandaDevolvendo(null);
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Devolver Demanda</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{demandaDevolvendo?.titulo}</strong>
            </p>
            <div className="space-y-2">
              <Label>O que não está funcionando? *</Label>
              <Textarea
                value={devolutivaText}
                onChange={(e) => setDevolutivaText(e.target.value)}
                placeholder="Descreva o problema encontrado..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDevolutivaDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDevolutiva}
              disabled={!devolutivaText.trim() || toggleMutation.isPending}
            >
              Devolver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
