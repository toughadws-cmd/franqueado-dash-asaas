import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, Flame, Sun, Snowflake } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { Agendamento, CreateAgendamentoData } from "@/hooks/useAgendamentos";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateAgendamentoData) => Promise<{ error: any }>;
  editData?: Agendamento | null;
  onUpdate?: (id: string, data: any) => Promise<{ error: any }>;
}

const origemOptions = [
  { value: "indicacao_aluno", label: "Indicação de Aluno" },
  { value: "instagram", label: "Instagram" },
  { value: "google", label: "Google" },
  { value: "visita_espontanea", label: "Visita Espontânea" },
  { value: "acao_comercial", label: "Ação Comercial" },
] as const;

function getCurso(idade: number | undefined) {
  if (!idade) return null;
  if (idade <= 8) return { nome: "Kids", cor: "curso-kids" };
  if (idade <= 10) return { nome: "Adventure", cor: "curso-adventure" };
  if (idade <= 14) return { nome: "Connect", cor: "curso-connect" };
  return { nome: "Discover", cor: "curso-discover" };
}

const cursoColors: Record<string, string> = {
  Kids: "bg-yellow-500/20 text-yellow-600 border-yellow-500",
  Adventure: "bg-green-500/20 text-green-600 border-green-500",
  Connect: "bg-purple-500/20 text-purple-600 border-purple-500",
  Discover: "bg-blue-500/20 text-blue-600 border-blue-500",
};

export function AgendamentoFormDialog({ open, onOpenChange, onSubmit, editData, onUpdate }: Props) {
  const [date, setDate] = useState<Date | undefined>();
  const [horario, setHorario] = useState("");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [idade, setIdade] = useState<string>("");
  const [nomeResponsavel, setNomeResponsavel] = useState("");
  const [origem, setOrigem] = useState<CreateAgendamentoData["origem"]>("visita_espontanea");
  const [indicacaoNome, setIndicacaoNome] = useState("");
  const [temperatura, setTemperatura] = useState<CreateAgendamentoData["temperatura"]>("morno");
  const [observacoes, setObservacoes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editData) {
      setDate(new Date(editData.data_agendamento + "T12:00:00"));
      setHorario(editData.horario?.slice(0, 5) || "");
      setNome(editData.nome);
      setTelefone(editData.telefone || "");
      setIdade(editData.idade?.toString() || "");
      setNomeResponsavel(editData.nome_responsavel || "");
      setOrigem(editData.origem);
      setIndicacaoNome(editData.indicacao_aluno_nome || "");
      setTemperatura(editData.temperatura);
      setObservacoes(editData.observacoes || "");
    } else {
      resetForm();
    }
  }, [editData, open]);

  function resetForm() {
    setDate(undefined);
    setHorario("");
    setNome("");
    setTelefone("");
    setIdade("");
    setNomeResponsavel("");
    setOrigem("visita_espontanea");
    setIndicacaoNome("");
    setTemperatura("morno");
    setObservacoes("");
  }

  const idadeNum = idade ? parseInt(idade) : undefined;
  const curso = getCurso(idadeNum);
  const showResponsavel = idadeNum !== undefined && idadeNum < 18;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!date || !horario || !nome) return;
    setSubmitting(true);

    const payload: CreateAgendamentoData = {
      data_agendamento: format(date, "yyyy-MM-dd"),
      horario: horario + ":00",
      nome: nome.trim(),
      telefone: telefone || undefined,
      idade: idadeNum,
      nome_responsavel: showResponsavel ? nomeResponsavel : undefined,
      origem,
      indicacao_aluno_nome: origem === "indicacao_aluno" ? indicacaoNome : undefined,
      temperatura,
      observacoes: observacoes || undefined,
    };

    let result;
    if (editData && onUpdate) {
      result = await onUpdate(editData.id, { ...payload, status: "remarcado" });
    } else {
      result = await onSubmit(payload);
    }
    setSubmitting(false);
    if (!result.error) {
      onOpenChange(false);
      resetForm();
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editData ? "Remarcar Agendamento" : "Novo Agendamento"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Date + Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Data *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "dd/MM/yyyy") : "Selecionar"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={date} onSelect={setDate} locale={ptBR} className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1.5">
              <Label>Horário *</Label>
              <Input type="time" value={horario} onChange={(e) => setHorario(e.target.value)} required />
            </div>
          </div>

          {/* Nome + Telefone */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder="Nome do lead" />
            </div>
            <div className="space-y-1.5">
              <Label>Telefone</Label>
              <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(00) 00000-0000" />
            </div>
          </div>

          {/* Idade + Curso badge */}
          <div className="space-y-1.5">
            <Label>Idade</Label>
            <div className="flex items-center gap-3">
              <Input type="number" min={1} max={100} value={idade} onChange={(e) => setIdade(e.target.value)} className="w-24" placeholder="Ex: 12" />
              {curso && (
                <Badge variant="outline" className={cn("curso-glow border-2 px-3 py-1 text-sm font-semibold", cursoColors[curso.nome], curso.cor)}>
                  {curso.nome}
                </Badge>
              )}
            </div>
          </div>

          {/* Responsável */}
          {showResponsavel && (
            <div className="space-y-1.5">
              <Label>Nome do Responsável</Label>
              <Input value={nomeResponsavel} onChange={(e) => setNomeResponsavel(e.target.value)} placeholder="Responsável legal" />
            </div>
          )}

          {/* Origem */}
          <div className="space-y-1.5">
            <Label>De onde veio? *</Label>
            <Select value={origem} onValueChange={(v) => setOrigem(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {origemOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {origem === "indicacao_aluno" && (
            <div className="space-y-1.5">
              <Label>Nome do aluno que indicou</Label>
              <Input value={indicacaoNome} onChange={(e) => setIndicacaoNome(e.target.value)} placeholder="Nome do aluno" />
            </div>
          )}

          {/* Termômetro */}
          <div className="space-y-1.5">
            <Label>Temperatura do Lead</Label>
            <div className="flex gap-2">
              {([
                { value: "quente" as const, icon: Flame, label: "Quente", color: "bg-red-500/20 text-red-500 border-red-500 hover:bg-red-500/30" },
                { value: "morno" as const, icon: Sun, label: "Morno", color: "bg-yellow-500/20 text-yellow-500 border-yellow-500 hover:bg-yellow-500/30" },
                { value: "frio" as const, icon: Snowflake, label: "Frio", color: "bg-blue-500/20 text-blue-500 border-blue-500 hover:bg-blue-500/30" },
              ]).map((t) => (
                <Button
                  key={t.value}
                  type="button"
                  variant="outline"
                  onClick={() => setTemperatura(t.value)}
                  className={cn("flex-1 gap-1.5 border-2 transition-all", temperatura === t.value ? t.color : "opacity-50")}
                >
                  <t.icon className="h-4 w-4" />
                  {t.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Observações */}
          <div className="space-y-1.5">
            <Label>Observações</Label>
            <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Notas sobre o lead..." rows={3} />
          </div>

          <Button type="submit" className="w-full" disabled={submitting || !date || !horario || !nome}>
            {submitting ? "Salvando..." : editData ? "Remarcar" : "Agendar"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
