import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarIcon, CheckCircle2, XCircle, CalendarClock, BookOpen, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useEscolaModulos } from "@/hooks/useEscolaModulos";
import { DiscountPopover, DescontoInfo } from "@/components/matriculas/DiscountPopover";
import { fireSmallConfetti } from "@/lib/confetti";
import { playSound } from "@/lib/sounds";
import type { Agendamento, ComparecimentoData } from "@/hooks/useAgendamentos";
import type { Escola } from "@/hooks/useEscolas";
import type { Livro } from "@/hooks/useLivros";

interface Profile {
  user_id: string;
  nome: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agendamento: Agendamento | null;
  onSubmit: (id: string, data: ComparecimentoData) => Promise<{ error: any }>;
  escolas: Escola[];
  livros: Livro[];
  userEscolaIds: string[];
}

type Resultado = "matricula_feita" | "matricula_perdida" | "reagendar_retorno";

export function CompareceuDialog({ open, onOpenChange, agendamento, onSubmit, escolas, livros, userEscolaIds }: Props) {
  const { user, isAdmin, isFranqueado } = useAuth();
  const { hasPermissao } = useEscolaModulos();
  const showProfitInfo = isAdmin || isFranqueado || hasPermissao('info_confidencial');

  // Result state
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [motivoPerda, setMotivoPerda] = useState("");
  const [retornoDate, setRetornoDate] = useState<Date | undefined>();
  const [submitting, setSubmitting] = useState(false);

  // Enrollment fields (when resultado === "matricula_feita")
  const [escolaId, setEscolaId] = useState("");
  const [dataMatricula, setDataMatricula] = useState<Date>(new Date());
  const [livroId, setLivroId] = useState("");
  const [precoVenda, setPrecoVenda] = useState("");
  const [desconto, setDesconto] = useState<DescontoInfo | undefined>();
  const [taxaMatriculaEnroll, setTaxaMatriculaEnroll] = useState("");
  const [mensalidadeEnroll, setMensalidadeEnroll] = useState("");
  const [consultorId, setConsultorId] = useState("");
  const [consultores, setConsultores] = useState<Profile[]>([]);
  const [nomeResponsavel, setNomeResponsavel] = useState("");

  const activeEscolas = escolas.filter(e => e.ativa && (userEscolaIds.length === 0 || userEscolaIds.includes(e.id)));
  const activeLivros = livros.filter(l => l.ativo);
  const livroSelecionado = activeLivros.find(l => l.id === livroId);
  const precoCusto = livroSelecionado?.preco_custo || null;
  const precoVendaNum = parseFloat(precoVenda.replace(',', '.')) || 0;
  const precoFinal = desconto?.precoFinal ?? precoVendaNum;

  // Pre-populate from agendamento
  useEffect(() => {
    if (agendamento && open) {
      if (agendamento.escola_id) setEscolaId(agendamento.escola_id);
      if (agendamento.consultor_id) setConsultorId(agendamento.consultor_id);
      setDataMatricula(new Date(agendamento.data_agendamento + "T12:00:00"));
      setNomeResponsavel((agendamento as any).nome_responsavel || "");
    }
  }, [agendamento, open]);

  const precisaResponsavel = (agendamento?.idade ?? null) !== null && (agendamento?.idade as number) < 18;

  // Fetch consultores for selected escola
  useEffect(() => {
    const fetchConsultores = async () => {
      if (!escolaId) { setConsultores([]); return; }
      const { data: escolaUsers } = await supabase
        .from('usuario_escolas').select('user_id').eq('escola_id', escolaId);
      if (!escolaUsers?.length) { setConsultores([]); return; }
      const userIds = escolaUsers.map(eu => eu.user_id);
      const { data } = await supabase
        .from('profiles').select('user_id, nome').eq('ativo', true).in('user_id', userIds).order('nome');
      if (data) {
        setConsultores(data);
        if (consultorId && !data.some(c => c.user_id === consultorId)) setConsultorId('');
      }
    };
    fetchConsultores();
  }, [escolaId]);

  // Clear discount when price changes
  useEffect(() => { setDesconto(undefined); }, [precoVenda]);

  function reset() {
    setResultado(null);
    setMotivoPerda("");
    setRetornoDate(undefined);
    setEscolaId("");
    setDataMatricula(new Date());
    setLivroId("");
    setPrecoVenda("");
    setDesconto(undefined);
    setTaxaMatriculaEnroll("");
    setMensalidadeEnroll("");
    setConsultorId("");
    setConsultores([]);
    setNomeResponsavel("");
    setSubmitting(false);
  }

  function handleOpenChange(v: boolean) {
    if (!v) reset();
    onOpenChange(v);
  }

  async function handleSubmit() {
    if (!agendamento || !resultado) return;
    setSubmitting(true);

    let matriculaId: string | undefined;

    // If "matricula_feita", register enrollment first
    if (resultado === "matricula_feita") {
      const taxaNum = parseFloat(taxaMatriculaEnroll.replace(',', '.')) || undefined;
      const mensNum = parseFloat(mensalidadeEnroll.replace(',', '.')) || undefined;

      const { error, matriculaId: newId } = await registrarMatriculaIndividualAndGetId(
        escolaId, dataMatricula, livroId, precoVendaNum, consultorId || undefined,
        desconto || { tipo: null, valor: null, precoOriginal: precoVendaNum, precoFinal: precoVendaNum },
        taxaNum, mensNum, nomeResponsavel.trim() || undefined
      );

      if (error) {
        setSubmitting(false);
        return;
      }
      matriculaId = newId;
    }

    const data: ComparecimentoData = {
      resultado,
      motivo_perda: resultado === "matricula_perdida" ? motivoPerda : undefined,
      data_retorno: resultado === "reagendar_retorno" && retornoDate ? format(retornoDate, "yyyy-MM-dd") : undefined,
      matricula_id: matriculaId,
    };

    const { error } = await onSubmit(agendamento.id, data);
    setSubmitting(false);

    if (!error) {
      if (resultado === "matricula_feita") {
        fireSmallConfetti();
        playSound('money');
      }
      handleOpenChange(false);
    }
  }

  async function registrarMatriculaIndividualAndGetId(
    eId: string, date: Date, lId: string, preco: number,
    cId?: string, desc?: DescontoInfo, taxa?: number, mens?: number,
    nomeResp?: string
  ): Promise<{ error: any; matriculaId?: string }> {
    if (!user) return { error: "Não autenticado" };

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dataStr = `${year}-${month}-${day}`;

    try {
      const { data, error } = await supabase.from('matriculas').insert({
        escola_id: eId,
        registrado_por: user.id,
        data_matricula: dataStr,
        livro_id: lId,
        consultor_id: cId || null,
        desconto_tipo: desc?.tipo || null,
        desconto_valor: desc?.valor || null,
        preco_original: desc?.precoOriginal || preco,
        preco_final: desc?.precoFinal || preco,
        taxa_matricula: taxa || null,
        mensalidade: mens || null,
        nome_responsavel: nomeResp || null,
      } as any).select('id').single();

      if (error) throw error;
      return { error: null, matriculaId: data?.id };
    } catch (error) {
      return { error };
    }
  }

  const enrollCanSubmit = resultado === "matricula_feita"
    ? escolaId && livroId && precoVendaNum > 0 && consultorId && (!precisaResponsavel || nomeResponsavel.trim())
    : true;

  const canSubmit = resultado && enrollCanSubmit && (
    resultado === "matricula_feita" ||
    (resultado === "matricula_perdida" && motivoPerda.trim()) ||
    (resultado === "reagendar_retorno" && retornoDate)
  );

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  if (!agendamento) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Atendimento — {agendamento.nome}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Resultado */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Resultado do atendimento</Label>
            <div className="grid grid-cols-3 gap-2">
              <Button type="button" variant={resultado === "matricula_feita" ? "default" : "outline"} size="sm"
                className={cn("flex flex-col h-auto py-3 gap-1", resultado === "matricula_feita" && "bg-green-600 hover:bg-green-700")}
                onClick={() => setResultado("matricula_feita")}>
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-[10px] leading-tight">Matrícula Feita</span>
              </Button>
              <Button type="button" variant={resultado === "matricula_perdida" ? "default" : "outline"} size="sm"
                className={cn("flex flex-col h-auto py-3 gap-1", resultado === "matricula_perdida" && "bg-red-600 hover:bg-red-700")}
                onClick={() => setResultado("matricula_perdida")}>
                <XCircle className="h-5 w-5" />
                <span className="text-[10px] leading-tight">Matrícula Perdida</span>
              </Button>
              <Button type="button" variant={resultado === "reagendar_retorno" ? "default" : "outline"} size="sm"
                className={cn("flex flex-col h-auto py-3 gap-1", resultado === "reagendar_retorno" && "bg-blue-600 hover:bg-blue-700")}
                onClick={() => setResultado("reagendar_retorno")}>
                <CalendarClock className="h-5 w-5" />
                <span className="text-[10px] leading-tight">Reagendar Retorno</span>
              </Button>
            </div>
          </div>

          {/* === MATRÍCULA FEITA: Enrollment Fields === */}
          {resultado === "matricula_feita" && (
            <div className="space-y-3 rounded-lg border border-green-500/30 bg-green-500/5 p-3">
              <Label className="text-sm font-medium text-green-700 dark:text-green-400">Dados da Matrícula</Label>

              {/* Escola */}
              <div className="space-y-1">
                <Label className="text-xs">Escola *</Label>
                <Select value={escolaId} onValueChange={setEscolaId}>
                  <SelectTrigger><SelectValue placeholder="Selecione a escola" /></SelectTrigger>
                  <SelectContent>
                    {activeEscolas.map(e => <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {/* Data */}
              <div className="space-y-1">
                <Label className="text-xs">Data da Matrícula</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left text-sm", !dataMatricula && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {format(dataMatricula, "dd/MM/yyyy", { locale: ptBR })}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={dataMatricula} onSelect={(d) => d && setDataMatricula(d)} locale={ptBR} className="pointer-events-auto" />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Livro */}
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1"><BookOpen className="h-3 w-3" /> Livro *</Label>
                <Select value={livroId} onValueChange={setLivroId}>
                  <SelectTrigger><SelectValue placeholder="Selecione o livro" /></SelectTrigger>
                  <SelectContent>
                    {activeLivros.map(l => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
                {showProfitInfo && precoCusto !== null && (
                  <span className="text-xs text-muted-foreground">Custo: {formatCurrency(precoCusto)}</span>
                )}
              </div>

              {/* Preço de Venda */}
              <div className="space-y-1">
                <Label className="text-xs">Preço de Venda *</Label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">R$</span>
                    <Input type="text" inputMode="decimal" value={precoVenda} onChange={e => setPrecoVenda(e.target.value)}
                      placeholder="0,00" className="pl-10 text-right font-mono" disabled={!livroId} />
                  </div>
                  <DiscountPopover precoOriginal={precoVendaNum || null} desconto={desconto} onApply={setDesconto} disabled={!precoVendaNum} />
                </div>
                {desconto && <span className="text-xs text-green-600">↳ Preço final: {formatCurrency(precoFinal)}</span>}
              </div>

              {/* Taxa + Mensalidade */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Taxa Matrícula</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">R$</span>
                    <Input type="text" inputMode="decimal" value={taxaMatriculaEnroll} onChange={e => setTaxaMatriculaEnroll(e.target.value)} placeholder="0,00" className="pl-10 text-right font-mono" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Mensalidade</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">R$</span>
                    <Input type="text" inputMode="decimal" value={mensalidadeEnroll} onChange={e => setMensalidadeEnroll(e.target.value)} placeholder="0,00" className="pl-10 text-right font-mono" />
                  </div>
                </div>
              </div>

              {/* Consultor */}
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1"><User className="h-3 w-3" /> Consultor *</Label>
                <Select value={consultorId} onValueChange={setConsultorId} disabled={!escolaId}>
                  <SelectTrigger><SelectValue placeholder={escolaId ? "Selecione o consultor" : "Selecione a escola primeiro"} /></SelectTrigger>
                  <SelectContent>
                    {consultores.length === 0
                      ? <div className="px-2 py-1.5 text-sm text-muted-foreground">Nenhum consultor</div>
                      : consultores.map(c => <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {(precisaResponsavel || nomeResponsavel) && (
                <div className="space-y-1">
                  <Label className="text-xs">
                    Nome do Responsável {precisaResponsavel && <span className="text-destructive">*</span>}
                  </Label>
                  <Input
                    value={nomeResponsavel}
                    onChange={(e) => setNomeResponsavel(e.target.value)}
                    placeholder="Nome completo do responsável"
                    maxLength={200}
                  />
                  {precisaResponsavel && (
                    <span className="text-xs text-muted-foreground">Obrigatório para menores de 18 anos.</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Motivo perda */}
          {resultado === "matricula_perdida" && (
            <div className="space-y-1.5">
              <Label className="text-sm">Motivo da perda *</Label>
              <Textarea placeholder="Explique o motivo..." value={motivoPerda} onChange={e => setMotivoPerda(e.target.value)} rows={2} />
            </div>
          )}

          {/* Retorno date */}
          {resultado === "reagendar_retorno" && (
            <div className="space-y-1.5">
              <Label className="text-sm">Data do retorno *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left", !retornoDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {retornoDate ? format(retornoDate, "PPP", { locale: ptBR }) : "Selecione a data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={retornoDate} onSelect={setRetornoDate} locale={ptBR} className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
          )}
        </div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => handleOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || submitting}>
            {submitting ? "Salvando..." : resultado === "matricula_feita" ? "Lançar Matrícula" : "Confirmar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
