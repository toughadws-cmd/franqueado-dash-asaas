import { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useMatriculas } from "@/hooks/useMatriculas";
import { useEscolas } from "@/hooks/useEscolas";
import { isTestSchool } from "@/lib/testSchoolUtils";

const parseDateString = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { TrendingUp, Building2, Activity, Gift, Check, Settings2, Users, Star, Trophy, Briefcase, MessageCircle } from "lucide-react";
import { motion } from "framer-motion";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useConquistasPremios } from "@/hooks/useConquistas";
import { useEscolaModulos } from "@/hooks/useEscolaModulos";
import { useReunioesFranqueados } from "@/hooks/useReunioesFranqueados";
import { FranchisingAgenda } from "@/components/franchising/FranchisingAgenda";
import { SatisfacaoRanking } from "@/components/franchising/SatisfacaoRanking";
import { UsageRanking } from "@/components/franchising/UsageRanking";
import { TreinamentosTab } from "@/components/franchising/TreinamentosTab";
import { AcessoRestritoTab } from "@/components/franchising/AcessoRestritoTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

interface StatusBoard {
  label: string;
  min: number;
  max: number;
  className: string;
  badgeClass: string;
}

const STATUS_BOARDS: StatusBoard[] = [
  { label: "EXTREMA-UNÇÃO", min: 0, max: 0, className: "franchising-board-extrema", badgeClass: "bg-gray-900/15 text-gray-900 dark:bg-gray-300/15 dark:text-gray-200" },
  { label: "UTI", min: 1, max: 4, className: "franchising-board-uti", badgeClass: "bg-red-500/15 text-red-600 dark:text-red-400" },
  { label: "ESTÁVEL", min: 5, max: 9, className: "franchising-board-estavel", badgeClass: "bg-orange-500/15 text-orange-600 dark:text-orange-400" },
  { label: "BOM", min: 10, max: 19, className: "franchising-board-bom", badgeClass: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400" },
  { label: "ÓTIMO", min: 20, max: Infinity, className: "franchising-board-otimo", badgeClass: "bg-green-500/15 text-green-600 dark:text-green-400" },
];

export default function Franchising() {
  const navigate = useNavigate();
  const { user, isAdmin, isSuperAdmin, loading, dataLoaded } = useAuth();
  const userId = user?.id || '';
  const { matriculas, fetchMatriculas } = useMatriculas();

  // Realtime: atualiza quando há mudanças em matriculas, e pausa polling quando aba está oculta
  useEffect(() => {
    const channel = supabase
      .channel('matriculas-franchising')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matriculas' }, () => {
        if (!document.hidden) fetchMatriculas();
      })
      .subscribe();

    // Refetch suave quando o usuário volta para a aba
    const onVisible = () => { if (!document.hidden) fetchMatriculas(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { escolas } = useEscolas();

  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [ano, setAno] = useState(now.getFullYear());
  const [consultorId, setConsultorId] = useState<string>("all");
  const [escolaFilter, setEscolaFilter] = useState<string>("all");

  const premiosMes = mes === 0 ? now.getMonth() + 1 : mes;
  const { premios, loading: premiosLoading, fetchPremios, marcarEnviado } = useConquistasPremios(premiosMes, ano);
  const { isModuloAtivo, toggleModulo } = useEscolaModulos();
  const { toast } = useToast();

  // Adesao status
  interface AdesaoRecord { id: string; escola_id: string; status: string; valor_mensal: number | null; data_inicio: string | null; notificacao_vista: boolean; }
  const [adesaoRecords, setAdesaoRecords] = useState<AdesaoRecord[]>([]);
  const [adesaoPendingCount, setAdesaoPendingCount] = useState(0);
  const [conversaDialogOpen, setConversaDialogOpen] = useState(false);
  const [vendaDialogOpen, setVendaDialogOpen] = useState(false);
  const [selectedEscolaId, setSelectedEscolaId] = useState<string | null>(null);
  const [vendaValor, setVendaValor] = useState('');
  const [vendaData, setVendaData] = useState('');

  const fetchAdesao = useCallback(async () => {
    const { data } = await supabase.from('adesao_status').select('*') as any;
    if (data) {
      setAdesaoRecords(data);
      setAdesaoPendingCount(data.filter((r: AdesaoRecord) => r.status === 'venda_feita' && !r.notificacao_vista).length);
    }
  }, []);

  useEffect(() => { fetchAdesao(); }, [fetchAdesao]);

  const getAdesaoStatus = (escolaId: string) => adesaoRecords.find(r => r.escola_id === escolaId)?.status || null;

  const handleCardClick = (escolaId: string) => {
    const st = getAdesaoStatus(escolaId);
    setSelectedEscolaId(escolaId);
    if (!st) {
      setConversaDialogOpen(true);
    } else if (st === 'em_conversa') {
      setVendaValor('');
      setVendaData('');
      setVendaDialogOpen(true);
    }
  };

  const confirmConversa = async () => {
    if (!selectedEscolaId || !user) return;
    await supabase.from('adesao_status').upsert({
      escola_id: selectedEscolaId,
      status: 'em_conversa',
      atualizado_por: user.id,
      updated_at: new Date().toISOString(),
    } as any, { onConflict: 'escola_id' });
    setConversaDialogOpen(false);
    toast({ title: 'Marcado como em conversa' });
    fetchAdesao();
  };

  const confirmVenda = async () => {
    if (!selectedEscolaId || !user || !vendaValor || !vendaData) return;
    const parts = vendaData.split('/');
    const dataIso = parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : vendaData;
    await supabase.from('adesao_status').upsert({
      escola_id: selectedEscolaId,
      status: 'venda_feita',
      valor_mensal: parseFloat(vendaValor),
      data_inicio: dataIso,
      atualizado_por: user.id,
      notificacao_vista: false,
      updated_at: new Date().toISOString(),
    } as any, { onConflict: 'escola_id' });
    setVendaDialogOpen(false);
    toast({ title: 'Venda registrada!' });
    fetchAdesao();
  };

  const cancelarConversa = async () => {
    if (!selectedEscolaId) return;
    await supabase.from('adesao_status').delete().eq('escola_id', selectedEscolaId);
    setVendaDialogOpen(false);
    toast({ title: 'Conversa cancelada' });
    fetchAdesao();
  };

  // Count pending (unapproved) users
  const [pendingCount, setPendingCount] = useState(0);
  useEffect(() => {
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("aprovado", false)
      .eq("ativo", true)
      .then(({ count }) => {
        setPendingCount(count || 0);
      });
  }, []);

  useEffect(() => {
    fetchPremios();
  }, [premiosMes, ano]);

  // Fetch consultores
  const [consultores, setConsultores] = useState<{ user_id: string; nome: string }[]>([]);
  // Fetch franqueados (users with franqueado role)
  const [franqueadosList, setFranqueadosList] = useState<{ user_id: string; nome: string }[]>([]);
  const { reunioes, createReuniao, updateReuniao, deleteReuniao } = useReunioesFranqueados();

  useEffect(() => {
    supabase
      .from("profiles")
      .select("user_id, nome")
      .then(({ data }) => {
        if (data) setConsultores(data);
      });

    // Fetch franqueados
    supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "franqueado")
      .then(async ({ data: roleData }) => {
        if (!roleData || roleData.length === 0) return;
        const ids = roleData.map(r => r.user_id);
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, nome")
          .in("user_id", ids)
          .eq("ativo", true)
          .order("nome");
        if (profiles) setFranqueadosList(profiles);
      });
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth", { replace: true });
      return;
    }
    if (!loading && dataLoaded && user && !isAdmin) navigate("/dashboard", { replace: true });
  }, [loading, dataLoaded, user, isAdmin, navigate]);

  const mesesPassados = mes === 0
    ? (ano === now.getFullYear() ? now.getMonth() + 1 : 12)
    : 1;

  const activeSchools = useMemo(() => {
    const refDate = mes === 0
      ? (ano === now.getFullYear() ? new Date(ano, now.getMonth() + 1, 0, 23, 59, 59) : new Date(ano, 12, 0, 23, 59, 59))
      : new Date(ano, mes, 0, 23, 59, 59);
    return escolas.filter(
      (e) => e.ativa && !isTestSchool(e.nome) && new Date(e.created_at) <= refDate
    );
  }, [escolas, mes, ano]);

  const filteredMatriculas = useMemo(() => {
    return matriculas.filter((m) => {
      const d = parseDateString(m.data_matricula);
      if (d.getFullYear() !== ano) return false;
      if (mes !== 0 && d.getMonth() + 1 !== mes) return false;
      if (consultorId !== "all" && m.consultor_id !== consultorId) return false;
      if (m.escola_nome && isTestSchool(m.escola_nome)) return false;
      return true;
    });
  }, [matriculas, mes, ano, consultorId]);

  const schoolCounts = useMemo(() => {
    const map = new Map<string, { nome: string; count: number }>();
    activeSchools.forEach((e) => map.set(e.id, { nome: e.nome, count: 0 }));
    filteredMatriculas.forEach((m) => {
      const entry = map.get(m.escola_id);
      if (entry) entry.count++;
    });
    if (mes === 0) {
      map.forEach((entry) => {
        entry.count = parseFloat((entry.count / mesesPassados).toFixed(1));
      });
    }
    return map;
  }, [activeSchools, filteredMatriculas, mes, mesesPassados]);

  const mediaRede = activeSchools.length > 0
    ? (filteredMatriculas.length / activeSchools.length / mesesPassados).toFixed(1)
    : "0.0";

  const boardData = useMemo(() => {
    const entries = Array.from(schoolCounts.values());
    const totalSchools = activeSchools.length;
    return STATUS_BOARDS.map((board) => {
      const schools = entries
        .filter((s) => s.count >= board.min && s.count <= board.max)
        .filter((s) => escolaFilter === "all" || s.nome === escolaFilter)
        .sort((a, b) => b.count - a.count);
      const pct = totalSchools > 0 ? Math.round((schools.length / totalSchools) * 100) : 0;
      return { ...board, schools, pct };
    });
  }, [schoolCounts, escolaFilter, activeSchools.length]);

  // Chart: evolução mensal da média da rede (jan até mês selecionado, dentro do ano)
  const evolutionData = useMemo(() => {
    const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
    const points: { month: string; media: number }[] = [];
    const limit = mes === 0 ? mesesPassados : mes;
    for (let m = 1; m <= limit; m++) {
      const endOfMonth = new Date(ano, m, 0, 23, 59, 59);
      const schoolsAtPoint = escolas.filter(
        (e) => e.ativa && !isTestSchool(e.nome) && new Date(e.created_at) <= endOfMonth
      );
      const monthMatriculas = matriculas.filter((mt) => {
        const d = parseDateString(mt.data_matricula);
        if (d.getMonth() + 1 !== m || d.getFullYear() !== ano) return false;
        if (mt.escola_nome && isTestSchool(mt.escola_nome)) return false;
        return true;
      });
      const avg = schoolsAtPoint.length > 0 ? monthMatriculas.length / schoolsAtPoint.length : 0;
      points.push({ month: MESES_CURTOS[m - 1], media: parseFloat(avg.toFixed(1)) });
    }
    return points;
  }, [matriculas, escolas, mes, ano, mesesPassados]);

  const anos = [now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2];

  if (loading || !dataLoaded) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Franchising</h1>
            <p className="text-sm text-muted-foreground">Controle de desempenho da rede</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="gap-2 relative" onClick={() => navigate("/usuarios")}>
              <Users className="h-4 w-4" />
              Gestão de Usuários
              {pendingCount > 0 && (
                <span className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">
                  {pendingCount}
                </span>
              )}
            </Button>
            <Button variant="outline" className="gap-2" onClick={() => navigate("/nps-admin")}>
              <Star className="h-4 w-4" />
              NPS
            </Button>
          </div>
        </div>

        <Tabs defaultValue="painel" className="w-full">
          <TabsList>
            <TabsTrigger value="painel">Painel</TabsTrigger>
            <TabsTrigger value="treinamentos">Treinamentos</TabsTrigger>
            {isAdmin && <TabsTrigger value="adesao">Adesão</TabsTrigger>}
            {isSuperAdmin && (
              <TabsTrigger value="acesso-restrito" className="relative">
                Acesso Restrito
                {adesaoPendingCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                    {adesaoPendingCount}
                  </span>
                )}
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="treinamentos">
            <TreinamentosTab />
          </TabsContent>

          <TabsContent value="acesso-restrito">
            <AcessoRestritoTab onAdesaoAck={fetchAdesao} />
          </TabsContent>

          {isAdmin && (
            <TabsContent value="adesao" className="space-y-4">
              <p className="text-sm text-muted-foreground">
                <span className="inline-block w-3 h-3 rounded-full bg-green-500 mr-1 align-middle" /> Pedagógico + Administrativo ativos
                <span className="inline-block w-3 h-3 rounded-full bg-yellow-500 ml-3 mr-1 align-middle" /> Em conversa
                <span className="inline-block w-3 h-3 rounded-full border border-border ml-3 mr-1 align-middle" /> Não iniciado
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {escolas.filter(e => e.ativa && !isTestSchool(e.nome)).map(escola => {
                  const pedAtivo = isModuloAtivo(escola.id, 'pedagogico');
                  const admAtivo = isModuloAtivo(escola.id, 'administrativo');
                  const complete = pedAtivo && admAtivo;
                  const adesaoSt = getAdesaoStatus(escola.id);
                  const wrapper = adesaoSt === 'venda_feita' ? 'adesao-card-complete' : adesaoSt === 'em_conversa' ? 'adesao-card-conversa' : '';
                  const isClickable = adesaoSt !== 'venda_feita';
                  return (
                    <div
                      key={escola.id}
                      className={`${wrapper} ${isClickable ? 'cursor-pointer' : ''}`}
                      onClick={() => isClickable && handleCardClick(escola.id)}
                    >
                      <div className={`p-3 rounded-xl ${!wrapper ? 'border border-border' : ''}`}>
                        <p className="text-sm font-semibold text-foreground truncate mb-2">{escola.nome}</p>
                        <div className="flex flex-wrap gap-1">
                          <Badge className={pedAtivo ? 'bg-green-500/15 text-green-600 dark:text-green-400 border-0' : 'bg-muted text-muted-foreground border-0'}>
                            {pedAtivo ? '✓' : '✗'} Pedagógico
                          </Badge>
                          <Badge className={admAtivo ? 'bg-green-500/15 text-green-600 dark:text-green-400 border-0' : 'bg-muted text-muted-foreground border-0'}>
                            {admAtivo ? '✓' : '✗'} Administrativo
                          </Badge>
                          {adesaoSt === 'em_conversa' && (
                            <Badge className="bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-0 gap-1">
                              <MessageCircle className="h-3 w-3" /> Em conversa
                            </Badge>
                          )}
                          {adesaoSt === 'venda_feita' && (
                            <Badge className="bg-green-500/15 text-green-600 dark:text-green-400 border-0 gap-1">
                              <Check className="h-3 w-3" /> Venda feita
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Dialog Em Conversa */}
              <Dialog open={conversaDialogOpen} onOpenChange={setConversaDialogOpen}>
                <DialogContent className="max-w-sm">
                  <DialogHeader>
                    <DialogTitle>Marcar como em conversa?</DialogTitle>
                    <DialogDescription>
                      A escola {escolas.find(e => e.id === selectedEscolaId)?.nome} será marcada como "em conversa" sobre adesão.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setConversaDialogOpen(false)}>Cancelar</Button>
                    <Button onClick={confirmConversa}>Confirmar</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* Dialog Venda Feita */}
              <Dialog open={vendaDialogOpen} onOpenChange={setVendaDialogOpen}>
                <DialogContent className="max-w-sm">
                  <DialogHeader>
                    <DialogTitle>Registrar venda</DialogTitle>
                    <DialogDescription>
                      Preencha os dados da adesão de {escolas.find(e => e.id === selectedEscolaId)?.nome}.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3">
                    <div>
                      <Label>Valor mensal (R$)</Label>
                      <Input type="number" placeholder="200.00" value={vendaValor} onChange={e => setVendaValor(e.target.value)} />
                    </div>
                    <div>
                      <Label>Data de início (DD/MM/AAAA)</Label>
                      <Input placeholder="01/04/2026" value={vendaData} onChange={e => setVendaData(e.target.value)} />
                    </div>
                  </div>
                  <DialogFooter className="flex-col sm:flex-row gap-2">
                    <Button variant="destructive" size="sm" onClick={cancelarConversa} className="sm:mr-auto">Desfazer conversa</Button>
                    <Button variant="outline" onClick={() => setVendaDialogOpen(false)}>Cancelar</Button>
                    <Button onClick={confirmVenda} disabled={!vendaValor || !vendaData}>Registrar</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </TabsContent>
          )}

          <TabsContent value="painel" className="space-y-6">

        {/* Card Sistema Five - Super Admin Only */}
        {isSuperAdmin && (
          <Card className="cursor-pointer border-primary/30 hover:border-primary/60 transition-colors" onClick={() => navigate('/sistema-five')}>
            <CardContent className="p-5 flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Briefcase className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Sistema Five</h3>
                <p className="text-sm text-muted-foreground">Gestão financeira completa — Empresas, Clientes, Financeiro e Relatórios</p>
              </div>
            </CardContent>
          </Card>
        )}
        {/* Agenda de Reuniões */}
        <FranchisingAgenda
          reunioes={reunioes}
          franqueados={franqueadosList}
          userId={userId}
          onCreateReuniao={createReuniao}
          onUpdateReuniao={updateReuniao}
          onDeleteReuniao={deleteReuniao}
        />

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
            <SelectTrigger className="h-9 w-full sm:w-[160px]">
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Ano todo</SelectItem>
              {MESES.map((m, i) => (
                <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
            <SelectTrigger className="h-9 w-full sm:w-[120px]">
              <SelectValue placeholder="Ano" />
            </SelectTrigger>
            <SelectContent>
              {anos.map((a) => (
                <SelectItem key={a} value={String(a)}>{a}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={consultorId} onValueChange={setConsultorId}>
            <SelectTrigger className="h-9 w-full sm:w-[200px]">
              <SelectValue placeholder="Consultor" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os consultores</SelectItem>
              {consultores.map((c) => (
                <SelectItem key={c.user_id} value={c.user_id}>{c.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={escolaFilter} onValueChange={setEscolaFilter}>
            <SelectTrigger className="h-9 w-full sm:w-[200px]">
              <SelectValue placeholder="Escola" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as escolas</SelectItem>
              {activeSchools.map((e) => (
                <SelectItem key={e.id} value={e.nome}>{e.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Average Card */}
        <div className="grid gap-4 sm:grid-cols-3">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <Card>
              <CardContent className="flex items-center gap-4 p-4 sm:p-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Média da rede</p>
                  <p className="text-2xl font-bold text-foreground sm:text-3xl">{mediaRede}</p>
                  <p className="text-xs text-muted-foreground">{mes === 0 ? "média mensal no ano" : "matrículas/escola no mês"}</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
            <Card>
              <CardContent className="flex items-center gap-4 p-4 sm:p-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Activity className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total de matrículas</p>
                  <p className="text-2xl font-bold text-foreground sm:text-3xl">{filteredMatriculas.length}</p>
                  <p className="text-xs text-muted-foreground">{mes === 0 ? "no ano selecionado" : "no mês selecionado"}</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}>
            <Card>
              <CardContent className="flex items-center gap-4 p-4 sm:p-6">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Escolas ativas</p>
                  <p className="text-2xl font-bold text-foreground sm:text-3xl">{activeSchools.length}</p>
                  <p className="text-xs text-muted-foreground">excluindo teste</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Status Boards */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {boardData.map((board, i) => (
            <motion.div
              key={board.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 * i }}
            >
              <div className={`relative rounded-xl p-[2px] ${board.className} overflow-hidden`}>
                <div className="relative rounded-[10px] bg-card p-4 overflow-hidden">
                  {board.label === "EXTREMA-UNÇÃO" && (
                    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
                      <span className="extrema-emoji extrema-emoji-1">☠️</span>
                      <span className="extrema-emoji extrema-emoji-2">⚰️</span>
                      <span className="extrema-emoji extrema-emoji-3">☠️</span>
                      <span className="extrema-emoji extrema-emoji-4">⚰️</span>
                      <span className="extrema-emoji extrema-emoji-5">☠️</span>
                    </div>
                  )}
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${board.badgeClass}`}>
                        {board.label}
                      </span>
                      <span className={`text-xs font-semibold ${board.badgeClass}`}>
                        {board.pct}%
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {board.min}–{board.max === Infinity ? "∞" : board.max} {mes === 0 ? "média" : "mat."}
                    </span>
                  </div>
                  <p className="mb-2 text-sm font-medium text-muted-foreground">
                    {board.schools.length} {board.schools.length === 1 ? "escola" : "escolas"}
                  </p>
                  <div className="flex max-h-60 flex-col gap-1.5 overflow-y-auto">
                    {board.schools.length === 0 ? (
                      <p className="py-4 text-center text-xs text-muted-foreground/60">Nenhuma escola</p>
                    ) : (
                      board.schools.map((s) => (
                        <div
                          key={s.nome}
                          className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm transition-colors hover:bg-muted"
                        >
                          <span className="truncate font-medium text-foreground">{s.nome}</span>
                          <span className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${board.badgeClass}`}>
                            {s.count}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Evolution Chart */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.5 }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Evolução da Média da Rede</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[280px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={evolutionData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorMediaRede" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="month" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} tickLine={{ stroke: 'hsl(var(--muted-foreground))' }} />
                    <YAxis tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }} tickLine={{ stroke: 'hsl(var(--muted-foreground))' }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
                      formatter={(value: number) => [`${value} mat/escola`, 'Média']}
                    />
                    <Area type="monotone" dataKey="media" name="Média" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorMediaRede)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Ganhadores do Mês */}
        {premios.filter(p => !p.enviado).length > 0 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.6 }}>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Gift className="h-5 w-5 text-primary" />
                  Ganhadores do Mês — Conquista 10ª Matrícula
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {premios.filter(p => !p.enviado).map((premio) => (
                    <div
                      key={premio.id}
                      className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">{premio.user_nome || 'Usuário'}</span>
                        <span className="text-xs text-muted-foreground">{premio.escola_nome}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="secondary" className="gap-1">
                          <Gift className="h-3 w-3" />
                          {premio.brinde}
                        </Badge>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1 text-xs"
                          onClick={() => marcarEnviado(premio.id, new Date())}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Enviado
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}


        {/* Card Ranking de Franqueados */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.55 }}>
          <Card className="cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all" onClick={() => navigate("/ranking-franqueados")}>
            <CardContent className="flex items-center gap-4 p-4 sm:p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Trophy className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">Ranking de Franqueados 360°</p>
                <p className="text-xs text-muted-foreground">Avaliação completa por 5 pilares: Comercial, Financeiro, Pedagógico, Retenção e Engajamento</p>
              </div>
              <Button variant="outline" size="sm" className="shrink-0">Ver ranking</Button>
            </CardContent>
          </Card>
        </motion.div>

        {/* Ranking de Satisfação */}
        <SatisfacaoRanking reunioes={reunioes} franqueados={franqueadosList} />

        {/* Ranking de Uso do Sistema */}
        <UsageRanking escolas={escolas} mes={mes} ano={ano} />

          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
