import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { MatricloudLayout } from "@/components/layout/MatricloudLayout";
import { useComissoes, ConsultorComissaoResumo, ComissaoMatricula } from "@/hooks/useComissoes";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { DollarSign, Users, CalendarDays, TrendingUp, Eye, Check, X, Percent } from "lucide-react";
import { ComissaoEvolutionChart } from "@/components/dashboard/ComissaoEvolutionChart";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useEscolaModulos } from "@/hooks/useEscolaModulos";

interface ConsultorProfile {
  user_id: string;
  nome: string;
  avatar_url: string | null;
  role: 'consultor' | 'franqueado';
}

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const formatCurrency = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function Comissoes() {
  const { user, isAdmin, isFranqueado, isConsultor, escolaIds, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { hasPermissao } = useEscolaModulos();
  const { configs, pagamentos, loading, upsertConfig, registrarPagamento, togglePago, calcularComissoes } = useComissoes(escolaIds);

  const [consultores, setConsultores] = useState<ConsultorProfile[]>([]);
  const [resumos, setResumos] = useState<ConsultorComissaoResumo[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [periodType, setPeriodType] = useState<"month" | "custom">("month");
  const [customFrom, setCustomFrom] = useState<Date | undefined>();
  const [customTo, setCustomTo] = useState<Date | undefined>();
  const [filterConsultor, setFilterConsultor] = useState<string>("all");
  const [detailDialog, setDetailDialog] = useState<ConsultorComissaoResumo | null>(null);
  const [configValues, setConfigValues] = useState<Record<string, string>>({});
  const [configTypes, setConfigTypes] = useState<Record<string, 'valor_fixo' | 'taxa_matricula'>>({});
  const [savingConfig, setSavingConfig] = useState<string | null>(null);

  // Dashboard filters
  const [dashFilterConsultor, setDashFilterConsultor] = useState<string>("all");
  const [dashFilterYear, setDashFilterYear] = useState(new Date().getFullYear());
  const [dashFilterMonth, setDashFilterMonth] = useState<string>("all");

  // Permission gate for comissões
  const canSeeComissoes = isAdmin || isFranqueado || hasPermissao('ver_comissoes');

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
    if (!authLoading && user && !canSeeComissoes) navigate("/dashboard", { replace: true });
  }, [user, authLoading, navigate, canSeeComissoes]);

  // Fetch consultores AND franqueados linked to escolaIds
  useEffect(() => {
    if (!escolaIds.length) return;
    const fetchConsultores = async () => {
      const { data: ue } = await supabase
        .from("usuario_escolas")
        .select("user_id")
        .in("escola_id", escolaIds);
      if (!ue?.length) return;
      const userIds = [...new Set(ue.map((u: any) => u.user_id))];
      
      // Get consultores AND franqueados
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds)
        .in("role", ["consultor", "franqueado"]);
      if (!roles?.length) { setConsultores([]); return; }
      
      const roleMap = new Map<string, 'consultor' | 'franqueado'>();
      roles.forEach((r: any) => {
        // Prefer franqueado role if user has both
        if (!roleMap.has(r.user_id) || r.role === 'franqueado') {
          roleMap.set(r.user_id, r.role);
        }
      });
      
      const relevantIds = [...roleMap.keys()];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, nome, avatar_url")
        .in("user_id", relevantIds)
        .eq("ativo", true);
      
      setConsultores(
        (profiles || []).map((p: any) => ({
          ...p,
          role: roleMap.get(p.user_id) || 'consultor',
        }))
      );
    };
    fetchConsultores();
  }, [escolaIds]);

  // Init config values from DB
  useEffect(() => {
    const vals: Record<string, string> = {};
    const types: Record<string, 'valor_fixo' | 'taxa_matricula'> = {};
    configs.forEach(c => {
      vals[c.consultor_id] = String(c.valor_comissao);
      types[c.consultor_id] = c.tipo_comissao || 'valor_fixo';
    });
    setConfigValues(vals);
    setConfigTypes(types);
  }, [configs]);

  const dateRange = useMemo(() => {
    if (periodType === "custom" && customFrom && customTo) {
      return { start: format(customFrom, "yyyy-MM-dd"), end: format(customTo, "yyyy-MM-dd") };
    }
    const d = new Date(selectedYear, selectedMonth - 1, 1);
    return { start: format(startOfMonth(d), "yyyy-MM-dd"), end: format(endOfMonth(d), "yyyy-MM-dd") };
  }, [periodType, selectedMonth, selectedYear, customFrom, customTo]);

  const loadResumos = useCallback(async () => {
    const targetConsultores = isConsultor && user
      ? [{ user_id: user.id, nome: "", avatar_url: null }]
      : consultores;
    const data = await calcularComissoes(dateRange.start, dateRange.end, targetConsultores);
    setResumos(data);
  }, [dateRange, consultores, calcularComissoes, isConsultor, user]);

  useEffect(() => { if (!loading) loadResumos(); }, [loadResumos, loading]);

  const handleSaveConfig = async (consultorId: string) => {
    if (!user || !escolaIds.length) return;
    setSavingConfig(consultorId);
    const tipo = configTypes[consultorId] || 'valor_fixo';
    const valor = tipo === 'taxa_matricula' ? 0 : parseFloat(configValues[consultorId] || "0");
    await upsertConfig(escolaIds[0], consultorId, valor, user.id, tipo);
    setSavingConfig(null);
  };

  const handleToggleTipoComissao = async (consultorId: string, newTipo: 'valor_fixo' | 'taxa_matricula') => {
    if (!user || !escolaIds.length) return;
    setConfigTypes(prev => ({ ...prev, [consultorId]: newTipo }));
    setSavingConfig(consultorId);
    const valor = newTipo === 'taxa_matricula' ? 0 : parseFloat(configValues[consultorId] || "0");
    await upsertConfig(escolaIds[0], consultorId, valor, user.id, newTipo);
    setSavingConfig(null);
  };

  const filteredResumos = useMemo(() => {
    if (filterConsultor === "all") return resumos;
    return resumos.filter(r => r.consultor_id === filterConsultor);
  }, [resumos, filterConsultor]);

  const totalComissoes = useMemo(() => filteredResumos.reduce((sum, r) => sum + r.total_comissao, 0), [filteredResumos]);

  // Dashboard data
  const filteredPagamentos = useMemo(() => {
    let filtered = pagamentos;
    if (dashFilterConsultor !== "all") filtered = filtered.filter(p => p.consultor_id === dashFilterConsultor);
    if (dashFilterYear) filtered = filtered.filter(p => p.ano === dashFilterYear);
    if (dashFilterMonth !== "all") filtered = filtered.filter(p => p.mes === parseInt(dashFilterMonth));
    return filtered;
  }, [pagamentos, dashFilterConsultor, dashFilterYear, dashFilterMonth]);

  const totalPago = useMemo(() => filteredPagamentos.filter(p => p.pago).reduce((s, p) => s + p.valor_total, 0), [filteredPagamentos]);
  const totalPendente = useMemo(() => filteredPagamentos.filter(p => !p.pago).reduce((s, p) => s + p.valor_total, 0), [filteredPagamentos]);

  const getInitials = (name: string) => name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  const getConsultorNome = (id: string) => consultores.find(c => c.user_id === id)?.nome || "—";

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  if (authLoading || loading) {
    return <MatricloudLayout><div className="flex items-center justify-center h-64 text-muted-foreground">Carregando...</div></MatricloudLayout>;
  }

  // CONSULTOR VIEW
  if (isConsultor && !isFranqueado && !isAdmin) {
    const myResumo = resumos.find(r => r.consultor_id === user?.id);
    const myConfig = configs.find(c => c.consultor_id === user?.id);

    return (
      <MatricloudLayout>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Minhas Comissões</h1>
            <p className="text-muted-foreground text-sm mt-1">Acompanhe suas comissões por matrículas</p>
          </div>

          {/* Period selector */}
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Mês</label>
              <Select value={String(selectedMonth)} onValueChange={v => setSelectedMonth(parseInt(v))}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Ano</label>
              <Select value={String(selectedYear)} onValueChange={v => setSelectedYear(parseInt(v))}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent>{years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          {/* My commission card */}
          <Card className="border-primary/20">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <DollarSign className="h-5 w-5 text-primary" />
                Comissão do Período
              </CardTitle>
              <CardDescription>
                {MONTHS[selectedMonth - 1]} {selectedYear}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {myConfig?.tipo_comissao === 'taxa_matricula' ? 'Modo' : 'Valor por matrícula'}
                  </p>
                  <p className="text-lg font-bold text-foreground">
                    {myConfig?.tipo_comissao === 'taxa_matricula' ? '100% da taxa' : formatCurrency(myConfig?.valor_comissao || 0)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Matrículas</p>
                  <p className="text-lg font-bold text-foreground">{myResumo?.qtd_matriculas || 0}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-2xl font-bold text-primary">{formatCurrency(myResumo?.total_comissao || 0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Enrollment list */}
          {myResumo && myResumo.matriculas.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Matrículas com Comissão</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Aluno</TableHead>
                      <TableHead>Escola</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead className="text-right">Comissão</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myResumo.matriculas.map(m => (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{(isAdmin || escolaIds.includes(m.escola_id || '')) ? (m.nome_aluno || "—") : "***"}</TableCell>
                        <TableCell>{m.escola_nome || "—"}</TableCell>
                        <TableCell>{format(new Date(m.data_matricula + "T12:00:00"), "dd/MM/yyyy")}</TableCell>
                        <TableCell className="text-right font-semibold text-primary">{formatCurrency(m.valor_comissao)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      </MatricloudLayout>
    );
  }

  // FRANQUEADO / ADMIN VIEW
  return (
    <MatricloudLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Comissões</h1>
          <p className="text-muted-foreground text-sm mt-1">Gerencie comissões dos consultores e franqueados</p>
        </div>

        <Tabs defaultValue="mensal" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="config">Configurar</TabsTrigger>
            <TabsTrigger value="mensal">Comissões do Mês</TabsTrigger>
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          </TabsList>

          {/* TAB: CONFIG */}
          <TabsContent value="config" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5" /> Valor de Comissão
                </CardTitle>
                <CardDescription>Defina o tipo e valor de comissão para cada consultor ou franqueado</CardDescription>
              </CardHeader>
              <CardContent>
                {consultores.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-8">Nenhum consultor ou franqueado vinculado às suas escolas</p>
                ) : (
                  <div className="space-y-3">
                    {consultores.map(c => {
                      const tipo = configTypes[c.user_id] || 'valor_fixo';
                      const isTaxa = tipo === 'taxa_matricula';
                      return (
                        <div key={c.user_id} className="flex flex-col gap-3 p-4 rounded-lg bg-muted/50">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9">
                              <AvatarImage src={c.avatar_url || undefined} />
                              <AvatarFallback className="bg-primary/10 text-primary text-xs">{getInitials(c.nome)}</AvatarFallback>
                            </Avatar>
                            <div className="flex-1">
                              <span className="font-medium text-sm">{c.nome}</span>
                              <Badge variant="outline" className="ml-2 text-xs">
                                {c.role === 'franqueado' ? 'Franqueado' : 'Consultor'}
                              </Badge>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Button
                              size="sm"
                              variant={!isTaxa ? "default" : "outline"}
                              className="text-xs"
                              onClick={() => !isTaxa ? null : handleToggleTipoComissao(c.user_id, 'valor_fixo')}
                              disabled={savingConfig === c.user_id}
                            >
                              <DollarSign className="h-3 w-3 mr-1" />
                              Valor fixo
                            </Button>
                            <Button
                              size="sm"
                              variant={isTaxa ? "default" : "outline"}
                              className="text-xs"
                              onClick={() => isTaxa ? null : handleToggleTipoComissao(c.user_id, 'taxa_matricula')}
                              disabled={savingConfig === c.user_id}
                            >
                              <Percent className="h-3 w-3 mr-1" />
                              100% da taxa
                            </Button>
                            {!isTaxa && (
                              <div className="flex items-center gap-2 ml-2">
                                <span className="text-sm text-muted-foreground">R$</span>
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  className="w-28"
                                  value={configValues[c.user_id] || ""}
                                  onChange={e => setConfigValues(prev => ({ ...prev, [c.user_id]: e.target.value }))}
                                  placeholder="0,00"
                                />
                                <Button
                                  size="sm"
                                  onClick={() => handleSaveConfig(c.user_id)}
                                  disabled={savingConfig === c.user_id}
                                >
                                  {savingConfig === c.user_id ? "..." : "Salvar"}
                                </Button>
                              </div>
                            )}
                            {isTaxa && (
                              <span className="text-xs text-muted-foreground ml-2">
                                Comissão = soma das taxas de matrícula lançadas
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB: MONTHLY */}
          <TabsContent value="mensal" className="space-y-4">
            {/* Filters */}
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Período</label>
                <Select value={periodType} onValueChange={v => setPeriodType(v as any)}>
                  <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="month">Mensal</SelectItem>
                    <SelectItem value="custom">Personalizado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {periodType === "month" && (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Mês</label>
                    <Select value={String(selectedMonth)} onValueChange={v => setSelectedMonth(parseInt(v))}>
                      <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                      <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Ano</label>
                    <Select value={String(selectedYear)} onValueChange={v => setSelectedYear(parseInt(v))}>
                      <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                      <SelectContent>{years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </>
              )}
              {periodType === "custom" && (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">De</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className={cn("w-36 justify-start text-left font-normal", !customFrom && "text-muted-foreground")}>
                          <CalendarDays className="mr-2 h-4 w-4" />
                          {customFrom ? format(customFrom, "dd/MM/yyyy") : "Início"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={customFrom} onSelect={setCustomFrom} className="p-3 pointer-events-auto" /></PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Até</label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className={cn("w-36 justify-start text-left font-normal", !customTo && "text-muted-foreground")}>
                          <CalendarDays className="mr-2 h-4 w-4" />
                          {customTo ? format(customTo, "dd/MM/yyyy") : "Fim"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={customTo} onSelect={setCustomTo} className="p-3 pointer-events-auto" /></PopoverContent>
                    </Popover>
                  </div>
                </>
              )}
              <div>
                <label className="text-xs font-medium text-muted-foreground">Pessoa</label>
                <Select value={filterConsultor} onValueChange={setFilterConsultor}>
                  <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    {consultores.map(c => <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredResumos.map(r => (
                <Card
                  key={r.consultor_id}
                  className="cursor-pointer transition-all hover:ring-2 hover:ring-primary/30"
                  onClick={() => setDetailDialog(r)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3 mb-3">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={r.consultor_avatar || undefined} />
                        <AvatarFallback className="bg-primary/10 text-primary text-xs">{getInitials(r.consultor_nome)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold text-sm">{r.consultor_nome}</p>
                        <p className="text-xs text-muted-foreground">
                          {r.tipo_comissao === 'taxa_matricula' ? '100% da taxa' : `${formatCurrency(r.valor_comissao_unitario)} / matrícula`}
                        </p>
                      </div>
                      <Eye className="ml-auto h-4 w-4 text-muted-foreground" />
                    </div>
                    <Separator className="mb-3" />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-xs text-muted-foreground">Matrículas</p>
                        <p className="text-lg font-bold">{r.qtd_matriculas}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Comissão</p>
                        <p className="text-lg font-bold text-primary">{formatCurrency(r.total_comissao)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {filteredResumos.length === 0 && (
              <p className="text-center text-muted-foreground py-8 text-sm">Nenhuma comissão neste período</p>
            )}

            {/* Total card */}
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <DollarSign className="h-6 w-6 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Total de comissões a pagar</p>
                    <p className="text-xs text-muted-foreground">
                      {periodType === "month" ? `${MONTHS[selectedMonth - 1]} ${selectedYear}` : "Período personalizado"}
                    </p>
                  </div>
                </div>
                <p className="text-2xl font-bold text-primary">{formatCurrency(totalComissoes)}</p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB: DASHBOARD */}
          <TabsContent value="dashboard" className="space-y-4">
            {/* Filters */}
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Pessoa</label>
                <Select value={dashFilterConsultor} onValueChange={setDashFilterConsultor}>
                  <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    {consultores.map(c => <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Ano</label>
                <Select value={String(dashFilterYear)} onValueChange={v => setDashFilterYear(parseInt(v))}>
                  <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                  <SelectContent>{years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Mês</label>
                <Select value={dashFilterMonth} onValueChange={setDashFilterMonth}>
                  <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    {MONTHS.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Summary cards */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardContent className="p-4 text-center">
                  <Check className="h-5 w-5 text-green-500 mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Total Pago</p>
                  <p className="text-xl font-bold text-green-600">{formatCurrency(totalPago)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <X className="h-5 w-5 text-amber-500 mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Total Pendente</p>
                  <p className="text-xl font-bold text-amber-600">{formatCurrency(totalPendente)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <TrendingUp className="h-5 w-5 text-primary mx-auto mb-1" />
                  <p className="text-xs text-muted-foreground">Total Geral</p>
                  <p className="text-xl font-bold text-primary">{formatCurrency(totalPago + totalPendente)}</p>
                </CardContent>
              </Card>
            </div>

            {/* Charts */}
            <ComissaoEvolutionChart
              pagamentos={pagamentos}
              getConsultorNome={getConsultorNome}
              year={dashFilterYear}
            />

            {/* Payments table */}
            <Card>
              <CardHeader><CardTitle className="text-base">Histórico de Pagamentos</CardTitle></CardHeader>
              <CardContent>
                {filteredPagamentos.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8 text-sm">Nenhum pagamento registrado</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pessoa</TableHead>
                        <TableHead>Período</TableHead>
                        <TableHead>Valor</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Data Pgto</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredPagamentos.map(p => (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{getConsultorNome(p.consultor_id)}</TableCell>
                          <TableCell>{MONTHS[p.mes - 1]} {p.ano}</TableCell>
                          <TableCell>{formatCurrency(p.valor_total)}</TableCell>
                          <TableCell>
                            <Badge variant={p.pago ? "default" : "secondary"} className={p.pago ? "bg-green-500/10 text-green-700 border-green-200" : ""}>
                              {p.pago ? "Pago" : "Pendente"}
                            </Badge>
                          </TableCell>
                          <TableCell>{p.data_pagamento ? format(new Date(p.data_pagamento + "T12:00:00"), "dd/MM/yyyy") : "—"}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" onClick={() => togglePago(p.id, !p.pago)}>
                              {p.pago ? "Desfazer" : "Marcar pago"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Register payment button */}
            {filteredResumos.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">Registrar Pagamento do Período</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {filteredResumos.filter(r => r.total_comissao > 0).map(r => (
                      <div key={r.consultor_id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-7 w-7">
                            <AvatarImage src={r.consultor_avatar || undefined} />
                            <AvatarFallback className="text-xs">{getInitials(r.consultor_nome)}</AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-medium">{r.consultor_nome}</span>
                          <span className="text-sm text-muted-foreground">— {formatCurrency(r.total_comissao)}</span>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            if (!user) return;
                            await registrarPagamento(escolaIds[0], r.consultor_id, selectedMonth, selectedYear, r.total_comissao, user.id);
                          }}
                        >
                          Registrar Pgto
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* Detail dialog */}
        <Dialog open={!!detailDialog} onOpenChange={() => setDetailDialog(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {detailDialog && (
                  <>
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={detailDialog.consultor_avatar || undefined} />
                      <AvatarFallback className="text-xs">{getInitials(detailDialog.consultor_nome)}</AvatarFallback>
                    </Avatar>
                    {detailDialog.consultor_nome} — Comissões
                  </>
                )}
              </DialogTitle>
            </DialogHeader>
            {detailDialog && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-2 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground">
                      {detailDialog.tipo_comissao === 'taxa_matricula' ? 'Modo' : 'Unitário'}
                    </p>
                    <p className="font-bold">
                      {detailDialog.tipo_comissao === 'taxa_matricula' ? '100% taxa' : formatCurrency(detailDialog.valor_comissao_unitario)}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground">Matrículas</p>
                    <p className="font-bold">{detailDialog.qtd_matriculas}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-primary/10">
                    <p className="text-xs text-muted-foreground">Total</p>
                    <p className="font-bold text-primary">{formatCurrency(detailDialog.total_comissao)}</p>
                  </div>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Aluno</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead className="text-right">Comissão</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detailDialog.matriculas.map(m => (
                      <TableRow key={m.id}>
                        <TableCell className="font-medium">{(isAdmin || escolaIds.includes(m.escola_id || '')) ? (m.nome_aluno || "—") : "***"}</TableCell>
                        <TableCell>{format(new Date(m.data_matricula + "T12:00:00"), "dd/MM/yyyy")}</TableCell>
                        <TableCell className="text-right font-semibold text-primary">{formatCurrency(m.valor_comissao)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </MatricloudLayout>
  );
}
