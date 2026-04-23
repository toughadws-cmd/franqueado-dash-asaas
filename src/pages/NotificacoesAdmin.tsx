import { useState, useMemo } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { Bell, Send, Clock, CheckCircle2, XCircle, Loader2, Smartphone, RefreshCw, FileText, Trash2, Plus, Zap, CalendarDays, Calendar as CalendarIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { addDays, startOfWeek, isSameDay, nextDay } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useAuth } from "@/contexts/AuthContext";
import { MultiSelect } from "@/components/ui/multi-select";
import { usePushSubscription } from "@/hooks/usePushSubscription";

const INTERNAL_ROUTES = [
  { label: "Hub", path: "/" },
  { label: "Dashboard", path: "/dashboard" },
  { label: "Matrículas", path: "/matriculas" },
  { label: "Ranking", path: "/ranking" },
  { label: "Programa de Pontos", path: "/programa-pontos" },
  { label: "Agendamentos", path: "/agendamentos" },
  { label: "CRM", path: "/crm" },
  { label: "Comissões", path: "/comissoes" },
  { label: "Livros", path: "/livros" },
  { label: "Relatórios", path: "/relatorios" },
  { label: "Metas", path: "/metas" },
  { label: "Escolas", path: "/escolas" },
  { label: "Franchising", path: "/franchising" },
  { label: "Configurações", path: "/configuracoes" },
  { label: "Minha Escola", path: "/administrativo" },
  { label: "Financeiro", path: "/administrativo/financeiro" },
  { label: "Alunos", path: "/administrativo/alunos" },
  { label: "Contratos", path: "/administrativo/contratos" },
  { label: "Planos e Preços", path: "/administrativo/planos" },
  { label: "Retenção", path: "/administrativo/retencao" },
  { label: "Pedagógico", path: "/pedagogico" },
  { label: "Turmas", path: "/pedagogico/turmas" },
  { label: "Marketing", path: "/marketing" },
  { label: "Notificações", path: "/notificacoes-admin" },
  { label: "Ranking Franqueados", path: "/ranking-franqueados" },
  { label: "NPS Admin", path: "/nps-admin" },
  { label: "Times Comerciais", path: "/times-comerciais" },
  { label: "Consultores", path: "/consultores" },
  { label: "Loja Admin", path: "/loja-admin" },
  { label: "Blog da Firma", path: "/blog" },
];

export default function NotificacoesAdmin() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { subscribe } = usePushSubscription();

  const roleOptions = [
    { value: "admin", label: "Administrador" },
    { value: "franqueado", label: "Franqueado" },
    { value: "consultor", label: "Consultor" },
    { value: "professor", label: "Professor" },
    { value: "adm", label: "ADM" },
    { value: "coordenador_pedagogico", label: "Coord. Pedagógico" },
  ];

  // Fetch all profiles for user filter
  const { data: allProfiles = [] } = useQuery({
    queryKey: ["all-profiles-notif"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, nome, email")
        .eq("ativo", true)
        .order("nome");
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch notification templates
  const { data: templates = [], isLoading: loadingTemplates } = useQuery({
    queryKey: ["notificacao-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notificacao_templates" as any)
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as any[];
    },
  });

  // Fetch welcome config
  const { data: welcomeConfig, isLoading: loadingWelcome } = useQuery({
    queryKey: ["notificacao-config-boas-vindas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notificacao_config" as any)
        .select("*")
        .eq("chave", "boas_vindas")
        .single();
      if (error && error.code !== "PGRST116") throw error;
      return data as any;
    },
  });

  // Form state - Enviar Agora
  const [titulo, setTitulo] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [userId, setUserId] = useState<string>("todos");
  const [roles, setRoles] = useState<string[]>([]);
  const [notifUrl, setNotifUrl] = useState("");
  const [notifUrlMode, setNotifUrlMode] = useState<"nenhum" | "interno" | "externo">("nenhum");
  const [sending, setSending] = useState(false);

  // Form state - Agendar
  const [agTitulo, setAgTitulo] = useState("");
  const [agMensagem, setAgMensagem] = useState("");
  const [agUserId, setAgUserId] = useState<string>("todos");
  const [agRoles, setAgRoles] = useState<string[]>([]);
  const [agDataHora, setAgDataHora] = useState("");
  const [agRecorrencia, setAgRecorrencia] = useState<string>("nenhuma");
  const [agUrl, setAgUrl] = useState("");
  const [agUrlMode, setAgUrlMode] = useState<"nenhum" | "interno" | "externo">("nenhum");
  const [scheduling, setScheduling] = useState(false);
  const [agMode, setAgMode] = useState<"especifica" | "semanal">("especifica");
  const [agDiasSemana, setAgDiasSemana] = useState<string[]>([]);
  const [agHorario, setAgHorario] = useState("09:00");

  // Form state - Templates
  const [tplTitulo, setTplTitulo] = useState("");
  const [tplMensagem, setTplMensagem] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Welcome config state
  const [savingWelcome, setSavingWelcome] = useState(false);

  // Reativar push state
  const [reactivating, setReactivating] = useState(false);

  // Fetch history
  const { data: notificacoes = [], isLoading } = useQuery({
    queryKey: ["notificacoes-push"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notificacoes_push")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  // Fetch push subscriptions with profiles
  const { data: dispositivos = [], isLoading: loadingDispositivos } = useQuery({
    queryKey: ["push-dispositivos"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data: subs, error } = await supabase
        .from("push_subscriptions")
        .select("id, user_id, endpoint, created_at");
      if (error) throw error;

      if (!subs || subs.length === 0) return [];

      const userIds = [...new Set(subs.map((s) => s.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, nome, email")
        .in("user_id", userIds);

      const { data: userEscolas } = await supabase
        .from("usuario_escolas")
        .select("user_id, escola_id")
        .in("user_id", userIds);

      const escolaIds = [...new Set((userEscolas || []).map((ue) => ue.escola_id))];
      const { data: escolasList } = escolaIds.length > 0
        ? await supabase.from("escolas").select("id, nome").in("id", escolaIds)
        : { data: [] };

      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));
      const ueMap = new Map((userEscolas || []).map((ue) => [ue.user_id, ue.escola_id]));
      const escolaMap = new Map((escolasList || []).map((e) => [e.id, e.nome]));

      return subs.map((s) => {
        const profile = profileMap.get(s.user_id);
        const eId = ueMap.get(s.user_id);
        return {
          ...s,
          nome: profile?.nome || "—",
          email: profile?.email || "—",
          escola_nome: eId ? escolaMap.get(eId) || "—" : "—",
        };
      });
    },
  });

  // Fetch PWA installs
  const { data: pwaInstalls = [], isLoading: loadingPwa } = useQuery({
    queryKey: ["pwa-installs"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pwa_installs" as any)
        .select("*");
      if (error) throw error;
      if (!data || data.length === 0) return [];

      const userIds = [...new Set((data as any[]).map((d: any) => d.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, nome, email")
        .in("user_id", userIds);

      const { data: userEscolas } = await supabase
        .from("usuario_escolas")
        .select("user_id, escola_id")
        .in("user_id", userIds);

      const escolaIds = [...new Set((userEscolas || []).map((ue) => ue.escola_id))];
      const { data: escolasList } = escolaIds.length > 0
        ? await supabase.from("escolas").select("id, nome").in("id", escolaIds)
        : { data: [] };

      const profileMap = new Map((profiles || []).map((p) => [p.user_id, p]));
      const ueMap = new Map((userEscolas || []).map((ue) => [ue.user_id, ue.escola_id]));
      const escolaMap = new Map((escolasList || []).map((e) => [e.id, e.nome]));

      return (data as any[]).map((d: any) => {
        const profile = profileMap.get(d.user_id);
        const eId = ueMap.get(d.user_id);
        return {
          ...d,
          nome: profile?.nome || "—",
          email: profile?.email || "—",
          escola_nome: eId ? escolaMap.get(eId) || "—" : "—",
        };
      });
    },
  });

  // Users with PWA but no push
  const pushUserIds = new Set(dispositivos.map((d: any) => d.user_id));
  const pwaOnly = pwaInstalls.filter((p: any) => !pushUserIds.has(p.user_id));

  const handleSelectTemplate = (templateId: string, setT: (v: string) => void, setM: (v: string) => void) => {
    if (templateId === "__none__") return;
    const tpl = templates.find((t: any) => t.id === templateId);
    if (tpl) {
      setT(tpl.titulo);
      setM(tpl.mensagem);
    }
  };

  const handleSaveTemplate = async () => {
    if (!tplTitulo.trim() || !tplMensagem.trim()) {
      toast.error("Preencha título e mensagem do modelo");
      return;
    }
    setSavingTemplate(true);
    try {
      const { error } = await supabase.from("notificacao_templates" as any).insert({
        titulo: tplTitulo,
        mensagem: tplMensagem,
        created_by: user!.id,
      } as any);
      if (error) throw error;
      toast.success("Modelo salvo com sucesso!");
      setTplTitulo("");
      setTplMensagem("");
      queryClient.invalidateQueries({ queryKey: ["notificacao-templates"] });
    } catch (err: any) {
      toast.error("Erro ao salvar modelo: " + err.message);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      const { error } = await supabase.from("notificacao_templates" as any).delete().eq("id", id);
      if (error) throw error;
      toast.success("Modelo excluído");
      queryClient.invalidateQueries({ queryKey: ["notificacao-templates"] });
    } catch (err: any) {
      toast.error("Erro ao excluir: " + err.message);
    }
  };

  const handleSaveWelcome = async (wTitulo: string, wMensagem: string, wAtivo: boolean) => {
    setSavingWelcome(true);
    try {
      const { error } = await supabase.from("notificacao_config" as any).upsert({
        chave: "boas_vindas",
        titulo: wTitulo,
        mensagem: wMensagem,
        ativo: wAtivo,
        updated_at: new Date().toISOString(),
      } as any, { onConflict: "chave" });
      if (error) throw error;
      toast.success("Configuração de boas-vindas salva!");
      queryClient.invalidateQueries({ queryKey: ["notificacao-config-boas-vindas"] });
    } catch (err: any) {
      toast.error("Erro ao salvar: " + err.message);
    } finally {
      setSavingWelcome(false);
    }
  };

  const handleSendNow = async () => {
    if (!titulo.trim() || !mensagem.trim()) {
      toast.error("Preencha título e mensagem");
      return;
    }
    setSending(true);
    try {
      // Save record
      const { data: notif, error: insertError } = await supabase
        .from("notificacoes_push")
        .insert({
          titulo,
          mensagem,
          tipo: "manual",
          user_id: userId === "todos" ? null : userId,
          roles: roles.length > 0 ? roles : null,
          created_by: user!.id,
        } as any)
        .select()
        .single();

      if (insertError) throw insertError;

      // Invoke edge function
      const payload: Record<string, any> = {
        titulo,
        mensagem,
        notificacao_id: notif.id,
        url: notifUrl.trim() || undefined,
      };
      if (userId !== "todos") payload.user_id = userId;
      if (roles.length > 0) payload.roles = roles;

      const { data: result, error: fnError } = await supabase.functions.invoke(
        "send-push-notification",
        { body: payload }
      );

      if (fnError) throw fnError;

      toast.success(`Notificação enviada! ${result?.sent || 0} dispositivos alcançados.`);
      setTitulo("");
      setMensagem("");
      setNotifUrl("");
      setNotifUrlMode("nenhum");
      setUserId("todos");
      setRoles([]);
      queryClient.invalidateQueries({ queryKey: ["notificacoes-push"] });
    } catch (err: any) {
      toast.error("Erro ao enviar: " + err.message);
    } finally {
      setSending(false);
    }
  };

  // Computed: scheduled notifications pending
  const agendadasPendentes = useMemo(() => {
    return (notificacoes || []).filter((n: any) => n.tipo === "agendada" && !n.enviada);
  }, [notificacoes]);

  const handleDeleteAgendada = async (id: string) => {
    try {
      const { error } = await supabase.from("notificacoes_push").delete().eq("id", id);
      if (error) throw error;
      toast.success("Agendamento excluído");
      queryClient.invalidateQueries({ queryKey: ["notificacoes-push"] });
    } catch (err: any) {
      toast.error("Erro ao excluir: " + err.message);
    }
  };

  const dayLabels = [
    { value: "0", label: "Dom" },
    { value: "1", label: "Seg" },
    { value: "2", label: "Ter" },
    { value: "3", label: "Qua" },
    { value: "4", label: "Qui" },
    { value: "5", label: "Sex" },
    { value: "6", label: "Sáb" },
  ];

  const handleSchedule = async () => {
    if (!agTitulo.trim() || !agMensagem.trim()) {
      toast.error("Preencha título e mensagem");
      return;
    }

    if (agMode === "semanal") {
      if (agDiasSemana.length === 0) {
        toast.error("Selecione pelo menos um dia da semana");
        return;
      }
      setScheduling(true);
      try {
        // Calculate next occurrence for each selected day
        const now = new Date();
        const daysInt = agDiasSemana.map(Number).sort();
        const [hours, minutes] = agHorario.split(":").map(Number);

        // Find the nearest next occurrence
        let nearestDate: Date | null = null;
        for (const dow of daysInt) {
          const candidate = new Date(now);
          const currentDow = now.getDay();
          let daysAhead = (dow - currentDow + 7) % 7;
          if (daysAhead === 0) {
            // Same day: check if time hasn't passed
            const todayTarget = new Date(now);
            todayTarget.setHours(hours, minutes, 0, 0);
            if (todayTarget <= now) daysAhead = 7;
          }
          candidate.setDate(now.getDate() + daysAhead);
          candidate.setHours(hours, minutes, 0, 0);
          if (!nearestDate || candidate < nearestDate) nearestDate = candidate;
        }

        const { error } = await supabase.from("notificacoes_push").insert({
          titulo: agTitulo,
          mensagem: agMensagem,
          tipo: "agendada",
          user_id: agUserId === "todos" ? null : agUserId,
          roles: agRoles.length > 0 ? agRoles : null,
          agendado_para: nearestDate!.toISOString(),
          recorrencia: "semanal",
          dias_semana: daysInt,
          url: agUrl.trim() || null,
          created_by: user!.id,
        } as any);

        if (error) throw error;
        toast.success("Notificação recorrente agendada!");
        setAgTitulo("");
        setAgMensagem("");
        setAgUrl("");
        setAgUrlMode("nenhum");
        setAgUserId("todos");
        setAgRoles([]);
        setAgDiasSemana([]);
        queryClient.invalidateQueries({ queryKey: ["notificacoes-push"] });
      } catch (err: any) {
        toast.error("Erro ao agendar: " + err.message);
      } finally {
        setScheduling(false);
      }
    } else {
      // Data específica mode (original logic)
      if (!agDataHora) {
        toast.error("Selecione a data e hora");
        return;
      }
      setScheduling(true);
      try {
        const { error } = await supabase.from("notificacoes_push").insert({
          titulo: agTitulo,
          mensagem: agMensagem,
          tipo: "agendada",
          user_id: agUserId === "todos" ? null : agUserId,
          roles: agRoles.length > 0 ? agRoles : null,
          agendado_para: new Date(agDataHora).toISOString(),
          recorrencia: agRecorrencia === "nenhuma" ? null : agRecorrencia,
          url: agUrl.trim() || null,
          created_by: user!.id,
        } as any);

        if (error) throw error;
        toast.success("Notificação agendada com sucesso!");
        setAgTitulo("");
        setAgMensagem("");
        setAgUrl("");
        setAgUrlMode("nenhum");
        setAgUserId("todos");
        setAgRoles([]);
        setAgDataHora("");
        setAgRecorrencia("nenhuma");
        queryClient.invalidateQueries({ queryKey: ["notificacoes-push"] });
      } catch (err: any) {
        toast.error("Erro ao agendar: " + err.message);
      } finally {
        setScheduling(false);
      }
    }
  };

  const handleReactivatePush = async () => {
    setReactivating(true);
    try {
      await subscribe();
      toast.success("Push reativado! Verifique se aparece na lista.");
      queryClient.invalidateQueries({ queryKey: ["push-dispositivos"] });
    } catch (err: any) {
      toast.error("Erro ao reativar push: " + err.message);
    } finally {
      setReactivating(false);
    }
  };

  const templateSelect = (setT: (v: string) => void, setM: (v: string) => void) => (
    <div className="space-y-2">
      <Label>Modelo pronto</Label>
      <Select onValueChange={(v) => handleSelectTemplate(v, setT, setM)}>
        <SelectTrigger>
          <SelectValue placeholder="Selecionar modelo..." />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">Nenhum (escrever manualmente)</SelectItem>
          {templates.map((t: any) => (
            <SelectItem key={t.id} value={t.id}>
              {t.titulo}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const userSelect = (value: string, onChange: (v: string) => void) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder="Selecione o usuário" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="todos">Todos os usuários</SelectItem>
        {allProfiles.map((p) => (
          <SelectItem key={p.user_id} value={p.user_id}>
            {p.nome} ({p.email})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const PlaceholderBadges = ({ onInsert, onInsertTitle }: { onInsert: (ph: string) => void; onInsertTitle?: (ph: string) => void }) => {
    const placeholders = ["{{nome}}", "{{escola}}", "{{email}}"];
    return (
      <div className="space-y-1.5">
        {onInsertTitle && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground w-16">Título:</span>
            {placeholders.map((ph) => (
              <Badge
                key={`title-${ph}`}
                variant="outline"
                className="cursor-pointer hover:bg-accent text-xs"
                onClick={() => onInsertTitle(ph)}
              >
                {ph}
              </Badge>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground w-16">Mensagem:</span>
          {placeholders.map((ph) => (
            <Badge
              key={`msg-${ph}`}
              variant="outline"
              className="cursor-pointer hover:bg-accent text-xs"
              onClick={() => onInsert(ph)}
            >
              {ph}
            </Badge>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Bell className="h-6 w-6 text-primary" />
            Painel de Notificações
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Envie notificações push para os usuários do app
          </p>
        </div>

        <Tabs defaultValue="enviar" className="space-y-4">
          <TabsList>
            <TabsTrigger value="enviar" className="gap-2">
              <Send className="h-4 w-4" /> Enviar Agora
            </TabsTrigger>
            <TabsTrigger value="agendar" className="gap-2">
              <Clock className="h-4 w-4" /> Agendar
            </TabsTrigger>
            <TabsTrigger value="modelos" className="gap-2">
              <FileText className="h-4 w-4" /> Modelos
            </TabsTrigger>
            <TabsTrigger value="dispositivos" className="gap-2">
              <Smartphone className="h-4 w-4" /> Dispositivos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="enviar">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Enviar Notificação Instantânea</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {templateSelect(setTitulo, setMensagem)}
                <div className="space-y-2">
                  <Label>Título</Label>
                  <Input
                    placeholder="Ex: 📢 Novidade!"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Mensagem</Label>
                  <Textarea
                    placeholder="Escreva a mensagem da notificação..."
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                    rows={3}
                  />
                </div>
                <PlaceholderBadges onInsert={(ph) => setMensagem(prev => prev + ph)} onInsertTitle={(ph) => setTitulo(prev => prev + ph)} />
                <div className="space-y-2">
                  <Label>Link de destino (opcional)</Label>
                  <Select value={notifUrlMode === "interno" ? notifUrl : notifUrlMode} onValueChange={(val) => {
                    if (val === "nenhum") { setNotifUrlMode("nenhum"); setNotifUrl(""); }
                    else if (val === "externo") { setNotifUrlMode("externo"); setNotifUrl(""); }
                    else { setNotifUrlMode("interno"); setNotifUrl(val); }
                  }}>
                    <SelectTrigger><SelectValue placeholder="Selecione o destino" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nenhum">Nenhum</SelectItem>
                      <SelectItem value="externo">🔗 Link externo (digitar)</SelectItem>
                      {INTERNAL_ROUTES.map(r => (
                        <SelectItem key={r.path} value={r.path}>{r.label} ({r.path})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {notifUrlMode === "externo" && (
                    <Input
                      placeholder="https://open.spotify.com/..."
                      value={notifUrl}
                      onChange={(e) => setNotifUrl(e.target.value)}
                    />
                  )}
                  <p className="text-xs text-muted-foreground">Selecione uma página interna ou digite um link externo</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Usuário (filtro)</Label>
                    {userSelect(userId, setUserId)}
                  </div>
                  <div className="space-y-2">
                    <Label>Setor (filtro)</Label>
                    <MultiSelect
                      options={roleOptions}
                      selected={roles}
                      onChange={setRoles}
                      placeholder="Todos os setores"
                    />
                  </div>
                </div>
                <Button onClick={handleSendNow} disabled={sending} className="w-full">
                  {sending ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Enviando...</>
                  ) : (
                    <><Send className="h-4 w-4" /> Disparar Notificação</>
                  )}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="agendar">
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Agendar Notificação</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Mode toggle */}
                  <div className="space-y-2">
                    <Label>Modo de agendamento</Label>
                    <div className="flex gap-2">
                      <Button
                        variant={agMode === "especifica" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setAgMode("especifica")}
                        className="gap-1.5"
                      >
                        <CalendarDays className="h-4 w-4" /> Data específica
                      </Button>
                      <Button
                        variant={agMode === "semanal" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setAgMode("semanal")}
                        className="gap-1.5"
                      >
                        <Clock className="h-4 w-4" /> Dias da semana
                      </Button>
                    </div>
                  </div>

                  {agMode === "semanal" ? (
                    <>
                      <div className="space-y-2">
                        <Label>Dias da semana</Label>
                        <ToggleGroup
                          type="multiple"
                          value={agDiasSemana}
                          onValueChange={setAgDiasSemana}
                          className="flex flex-wrap gap-1"
                        >
                          {dayLabels.map((d) => (
                            <ToggleGroupItem
                              key={d.value}
                              value={d.value}
                              variant="outline"
                              className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground px-3"
                            >
                              {d.label}
                            </ToggleGroupItem>
                          ))}
                        </ToggleGroup>
                      </div>
                      <div className="space-y-2">
                        <Label>Horário de envio</Label>
                        <Input
                          type="time"
                          value={agHorario}
                          onChange={(e) => setAgHorario(e.target.value)}
                          className="w-40"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Data e Hora</Label>
                        <Input
                          type="datetime-local"
                          value={agDataHora}
                          onChange={(e) => setAgDataHora(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Recorrência</Label>
                        <Select value={agRecorrencia} onValueChange={setAgRecorrencia}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="nenhuma">Sem recorrência</SelectItem>
                            <SelectItem value="diaria">Diária</SelectItem>
                            <SelectItem value="semanal">Semanal</SelectItem>
                            <SelectItem value="mensal">Mensal</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}

                  {templateSelect(setAgTitulo, setAgMensagem)}
                  <div className="space-y-2">
                    <Label>Título</Label>
                    <Input
                      placeholder="Ex: ⏰ Lembrete!"
                      value={agTitulo}
                      onChange={(e) => setAgTitulo(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Mensagem</Label>
                    <Textarea
                      placeholder="Escreva a mensagem..."
                      value={agMensagem}
                      onChange={(e) => setAgMensagem(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <PlaceholderBadges onInsert={(ph) => setAgMensagem(prev => prev + ph)} onInsertTitle={(ph) => setAgTitulo(prev => prev + ph)} />
                  <div className="space-y-2">
                    <Label>Link de destino (opcional)</Label>
                    <Select value={agUrlMode === "interno" ? agUrl : agUrlMode} onValueChange={(val) => {
                      if (val === "nenhum") { setAgUrlMode("nenhum"); setAgUrl(""); }
                      else if (val === "externo") { setAgUrlMode("externo"); setAgUrl(""); }
                      else { setAgUrlMode("interno"); setAgUrl(val); }
                    }}>
                      <SelectTrigger><SelectValue placeholder="Selecione o destino" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nenhum">Nenhum</SelectItem>
                        <SelectItem value="externo">🔗 Link externo (digitar)</SelectItem>
                        {INTERNAL_ROUTES.map(r => (
                          <SelectItem key={r.path} value={r.path}>{r.label} ({r.path})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {agUrlMode === "externo" && (
                      <Input
                        placeholder="https://open.spotify.com/..."
                        value={agUrl}
                        onChange={(e) => setAgUrl(e.target.value)}
                      />
                    )}
                    <p className="text-xs text-muted-foreground">Selecione uma página interna ou digite um link externo</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Usuário (filtro)</Label>
                      {userSelect(agUserId, setAgUserId)}
                    </div>
                    <div className="space-y-2">
                      <Label>Setor (filtro)</Label>
                      <MultiSelect
                        options={roleOptions}
                        selected={agRoles}
                        onChange={setAgRoles}
                        placeholder="Todos os setores"
                      />
                    </div>
                  </div>
                  <Button onClick={handleSchedule} disabled={scheduling} className="w-full">
                    {scheduling ? (
                      <><Loader2 className="h-4 w-4 animate-spin" /> Agendando...</>
                    ) : (
                      <><Clock className="h-4 w-4" /> Agendar Notificação</>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* Pending scheduled notifications */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <CalendarDays className="h-5 w-5" /> Agendadas Pendentes
                    </span>
                    <Badge variant="secondary">{agendadasPendentes.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {agendadasPendentes.length === 0 ? (
                    <p className="text-center text-muted-foreground py-6">Nenhuma notificação agendada.</p>
                  ) : (
                    <div className="space-y-2">
                      {agendadasPendentes.map((n: any) => {
                        const diasSemanaArr = n.dias_semana as number[] | null;
                        const diasLabel = diasSemanaArr
                          ? diasSemanaArr.map((d: number) => dayLabels[d]?.label).join(", ")
                          : null;
                        return (
                          <div key={n.id} className="flex items-center justify-between rounded-lg border border-border p-3 gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{n.titulo}</p>
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">{n.mensagem}</p>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <Badge variant="outline" className="text-[10px]">
                                  {n.agendado_para ? format(new Date(n.agendado_para), "dd/MM/yyyy HH:mm", { locale: ptBR }) : "—"}
                                </Badge>
                                {n.recorrencia && (
                                  <Badge variant="secondary" className="text-[10px]">
                                    {n.recorrencia === "diaria" ? "Diária" : n.recorrencia === "semanal" ? "Semanal" : "Mensal"}
                                  </Badge>
                                )}
                                {diasLabel && (
                                  <Badge variant="secondary" className="text-[10px]">
                                    {diasLabel}
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => handleDeleteAgendada(n.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="modelos">
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Plus className="h-5 w-5" /> Criar Novo Modelo
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Título</Label>
                    <Input
                      placeholder="Ex: 📢 Novidade na plataforma!"
                      value={tplTitulo}
                      onChange={(e) => setTplTitulo(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Mensagem</Label>
                    <Textarea
                      placeholder="Mensagem padrão do modelo..."
                      value={tplMensagem}
                      onChange={(e) => setTplMensagem(e.target.value)}
                      rows={3}
                    />
                  </div>
                  <PlaceholderBadges onInsert={(ph) => setTplMensagem(prev => prev + ph)} onInsertTitle={(ph) => setTplTitulo(prev => prev + ph)} />
                  <Button onClick={handleSaveTemplate} disabled={savingTemplate}>
                    {savingTemplate ? (
                      <><Loader2 className="h-4 w-4 animate-spin" /> Salvando...</>
                    ) : (
                      <><Plus className="h-4 w-4" /> Salvar Modelo</>
                    )}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center justify-between">
                    <span>Modelos Salvos</span>
                    <Badge variant="secondary">{templates.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingTemplates ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : templates.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">Nenhum modelo cadastrado ainda.</p>
                  ) : (
                    <div className="space-y-3">
                      {templates.map((t: any) => (
                        <div key={t.id} className="flex items-start justify-between border rounded-lg p-3 gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm">{t.titulo}</p>
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{t.mensagem}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="shrink-0 text-destructive hover:text-destructive"
                            onClick={() => handleDeleteTemplate(t.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Welcome notification config */}
              <WelcomeConfigCard
                config={welcomeConfig}
                loading={loadingWelcome}
                saving={savingWelcome}
                onSave={handleSaveWelcome}
              />
            </div>
          </TabsContent>

          <TabsContent value="dispositivos" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center justify-between">
                  <span>✅ Push Ativo</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleReactivatePush}
                      disabled={reactivating}
                    >
                      {reactivating ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                      ) : (
                        <RefreshCw className="h-4 w-4 mr-1" />
                      )}
                      Reativar meu Push
                    </Button>
                    <Badge variant="default" className="text-sm">
                      {dispositivos.length} dispositivo{dispositivos.length !== 1 ? "s" : ""}
                    </Badge>
                  </div>
                </CardTitle>
                <p className="text-xs text-muted-foreground">Usuários que instalaram o app E ativaram notificações push.</p>
              </CardHeader>
              <CardContent>
                {loadingDispositivos ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : dispositivos.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    Nenhum dispositivo com push ativo ainda.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nome</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Escola</TableHead>
                          <TableHead>Cadastrado em</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dispositivos.map((d: any) => (
                          <TableRow key={d.id}>
                            <TableCell className="font-medium text-sm">{d.nome}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{d.email}</TableCell>
                            <TableCell className="text-sm">{d.escola_nome}</TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {format(new Date(d.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center justify-between">
                  <span>📱 Só PWA (sem push)</span>
                  <Badge variant="secondary" className="text-sm">
                    {pwaOnly.length} usuário{pwaOnly.length !== 1 ? "s" : ""}
                  </Badge>
                </CardTitle>
                <p className="text-xs text-muted-foreground">Usuários que instalaram o app mas ainda não ativaram notificações.</p>
              </CardHeader>
              <CardContent>
                {loadingPwa ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : pwaOnly.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">
                    Nenhum usuário com PWA sem push no momento.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nome</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Escola</TableHead>
                          <TableHead>Plataforma</TableHead>
                          <TableHead>Instalado em</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pwaOnly.map((d: any) => (
                          <TableRow key={d.id}>
                            <TableCell className="font-medium text-sm">{d.nome}</TableCell>
                            <TableCell className="text-sm text-muted-foreground">{d.email}</TableCell>
                            <TableCell className="text-sm">{d.escola_nome}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs capitalize">{d.platform}</Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {format(new Date(d.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Histórico */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Histórico de Notificações</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : notificacoes.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Nenhuma notificação enviada ainda.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Título</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Resultado</TableHead>
                      <TableHead>Data</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {notificacoes.map((n: any) => (
                      <TableRow key={n.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium text-sm">{n.titulo}</p>
                            <p className="text-xs text-muted-foreground truncate max-w-[200px]">{n.mensagem}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={n.tipo === "agendada" ? "secondary" : "default"} className="text-xs">
                            {n.tipo === "agendada" ? "Agendada" : "Manual"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {n.enviada ? (
                            <span className="flex items-center gap-1 text-green-500 text-xs">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Enviada
                            </span>
                          ) : n.tipo === "agendada" ? (
                            <span className="flex items-center gap-1 text-yellow-500 text-xs">
                              <Clock className="h-3.5 w-3.5" /> Pendente
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-muted-foreground text-xs">
                              <XCircle className="h-3.5 w-3.5" /> Não enviada
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {n.resultado
                            ? `${(n.resultado as any).sent || 0} enviadas, ${(n.resultado as any).failed || 0} falhas`
                            : "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {format(new Date(n.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function WelcomeConfigCard({
  config,
  loading,
  saving,
  onSave,
}: {
  config: any;
  loading: boolean;
  saving: boolean;
  onSave: (titulo: string, mensagem: string, ativo: boolean) => void;
}) {
  const [titulo, setTitulo] = useState(config?.titulo || "");
  const [mensagem, setMensagem] = useState(config?.mensagem || "");
  const [ativo, setAtivo] = useState(config?.ativo || false);
  const [initialized, setInitialized] = useState(false);

  // Sync from config when loaded
  if (config && !initialized) {
    setTitulo(config.titulo);
    setMensagem(config.mensagem);
    setAtivo(config.ativo);
    setInitialized(true);
  }

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Zap className="h-5 w-5 text-primary" /> Notificação Automática — Boas-Vindas
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Enviada automaticamente quando o usuário ativa as notificações push pela primeira vez. Use <code className="bg-muted px-1 rounded">{"{nome}"}</code> para inserir o nome do usuário.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <Label htmlFor="welcome-switch">Ativa</Label>
              <Switch id="welcome-switch" checked={ativo} onCheckedChange={setAtivo} />
            </div>
            <div className="space-y-2">
              <Label>Título</Label>
              <Input
                placeholder="Ex: Bem-vindo(a)! 🎉"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Mensagem</Label>
              <Textarea
                placeholder="Ex: Olá {nome}, você ativou as notificações!"
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
                rows={3}
              />
            </div>
            <Button onClick={() => onSave(titulo, mensagem, ativo)} disabled={saving}>
              {saving ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Salvando...</>
              ) : (
                "Salvar Configuração"
              )}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
