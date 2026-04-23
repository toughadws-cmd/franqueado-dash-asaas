import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, ShieldCheck, Users } from "lucide-react";
import { CloudBackground } from "@/components/ui/cloud-background";
import { useAuth } from "@/contexts/AuthContext";
import { useEscolaModulos } from "@/hooks/useEscolaModulos";
import { useEscolas } from "@/hooks/useEscolas";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/ThemeToggle";
import logoLight from "@/assets/logo.png";
import logoDark from "@/assets/logo-dark.png";

const ROLE_LABELS: Record<string, string> = {
  consultor: "Comercial",
  professor: "Professor",
  coordenador_pedagogico: "Coord. Pedagógico",
  adm: "ADM",
  franqueado: "Franqueado",
  admin: "Administrador",
};

interface Permissao {
  key: string;
  label: string;
  description: string;
}

const PERMISSOES: Permissao[] = [
  { key: "info_confidencial", label: "Informações Confidenciais", description: "Lucro, margem e custo de livros" },
  { key: "ver_financeiro", label: "Financeiro", description: "Acesso ao menu Financeiro no Administrativo" },
  { key: "ver_inadimplencia", label: "Inadimplência", description: "Visualizar alunos inadimplentes e cobranças" },
  { key: "ver_receitas_despesas", label: "Receitas e Despesas", description: "Ver receitas e despesas detalhadas" },
  { key: "ver_recebimentos_mes", label: "Recebimentos do Mês", description: "Card de progresso de recebimentos no Financeiro" },
  { key: "ver_resumo_mes", label: "Resumo do Mês", description: "Card de resumo receitas vs despesas no Financeiro" },
  { key: "ver_despesas", label: "Aba Despesas", description: "Acesso à aba de Despesas no Financeiro" },
  { key: "ver_despesas_vencidas", label: "Despesas Vencidas", description: "Card de despesas vencidas no dashboard Financeiro" },
  { key: "ver_despesas_a_vencer", label: "Despesas a Vencer", description: "Card de despesas a vencer no dashboard Financeiro" },
  { key: "lancar_recebimento", label: "Lançar Recebimento", description: "Botão de lançar recebimento (Financeiro e Minha Escola)" },
  { key: "alterar_vencimento", label: "Alterar Vencimento", description: "Botão de alterar vencimento (Financeiro e Minha Escola)" },
  { key: "ver_faturamento", label: "Faturamento", description: "Ver cards de faturamento no Dashboard" },
  { key: "ver_comissoes", label: "Comissões", description: "Acesso à página de Comissões" },
  { key: "ver_planos_precos", label: "Planos e Preços", description: "Acesso à página de Planos e Preços no Administrativo" },
];

interface ColaboradorProfile {
  user_id: string;
  nome: string;
  email: string;
  roles: string[];
  escola_ids: string[];
}

interface UserModuloState {
  [userId: string]: { [modulo: string]: boolean | null };
}

export default function AcessosColaboradores() {
  const navigate = useNavigate();
  const { user, loading, isAdmin, isFranqueado, escolaIds } = useAuth();
  const { setUserModulo } = useEscolaModulos();
  const { escolas } = useEscolas();
  const [colaboradores, setColaboradores] = useState<ColaboradorProfile[]>([]);
  const [modulosState, setModulosState] = useState<UserModuloState>({});
  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [escolaFilter, setEscolaFilter] = useState<string>("");

  const escolasAtivas = escolas
    .filter((e) => e.ativa)
    .sort((a, b) => a.nome.localeCompare(b.nome));

  // Pre-select first school for admins
  useEffect(() => {
    if (isAdmin && escolasAtivas.length > 0 && !escolaFilter) {
      setEscolaFilter(escolasAtivas[0].id);
    }
  }, [isAdmin, escolasAtivas.length]);

  useEffect(() => {
    if (!loading && !user) navigate("/auth", { replace: true });
    if (!loading && user && !isAdmin && !isFranqueado) navigate("/", { replace: true });
  }, [user, loading, isAdmin, isFranqueado, navigate]);

  const targetEscolaIds = isAdmin ? (escolaFilter ? [escolaFilter] : []) : escolaIds;

  const fetchData = useCallback(async () => {
    if (!targetEscolaIds.length) return;
    try {
      setLoadingData(true);
      // Get users linked to these schools
      const { data: ue } = await supabase
        .from("usuario_escolas")
        .select("user_id, escola_id")
        .in("escola_id", targetEscolaIds);
      if (!ue?.length) { setColaboradores([]); setLoadingData(false); return; }

      const userIds = [...new Set(ue.map((u) => u.user_id))];

      // Get profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, nome, email")
        .in("user_id", userIds);

      if (!profiles?.length) { setColaboradores([]); setLoadingData(false); return; }

      // Get roles from user_roles table
      const { data: rolesData } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds);

      const userRolesMap = new Map<string, string[]>();
      rolesData?.forEach((r: any) => {
        const existing = userRolesMap.get(r.user_id) || [];
        existing.push(r.role);
        userRolesMap.set(r.user_id, existing);
      });

      // Filter out franqueados and admins — only show collaborators
      const collabs = profiles.filter((p) => {
        const roles = userRolesMap.get(p.user_id) || [];
        return !roles.includes("franqueado") && !roles.includes("admin");
      });

      const colaboradoresList: ColaboradorProfile[] = collabs.map((p) => ({
        user_id: p.user_id,
        nome: p.nome || p.email || "Sem nome",
        email: p.email || "",
        roles: userRolesMap.get(p.user_id) || [],
        escola_ids: ue.filter((u) => u.user_id === p.user_id).map((u) => u.escola_id),
      }));

      setColaboradores(colaboradoresList);

      // Batch fetch all usuario_modulos in a single query
      const { data: allUserModulos } = await supabase
        .from("usuario_modulos")
        .select("*")
        .in("user_id", userIds);

      const allModulos: UserModuloState = {};
      colaboradoresList.forEach((c) => {
        const map: Record<string, boolean | null> = {};
        PERMISSOES.forEach((p) => {
          const found = (allUserModulos || []).find(
            (m: any) => m.user_id === c.user_id && m.modulo === p.key
          );
          map[p.key] = found ? found.ativo : null;
        });
        allModulos[c.user_id] = map;
      });
      setModulosState(allModulos);
    } catch (err) {
      console.error("Error loading acessos:", err);
    } finally {
      setLoadingData(false);
    }
  }, [targetEscolaIds.join(",")]);

  useEffect(() => {
    if (user && targetEscolaIds.length) fetchData();
  }, [user, targetEscolaIds.join(","), fetchData]);

  const handleToggle = async (userId: string, permKey: string, newValue: boolean) => {
    const saveKey = `${userId}-${permKey}`;
    setSaving(saveKey);
    try {
      await setUserModulo(userId, permKey, newValue);
      setModulosState((prev) => ({
        ...prev,
        [userId]: { ...prev[userId], [permKey]: newValue },
      }));
      toast({ title: "Permissão atualizada", description: `${permKey} ${newValue ? "ativada" : "desativada"}` });
    } catch {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const getEscolaNome = (id: string) => escolas.find((e) => e.id === id)?.nome || id;

  if (loading || !user) return null;

  return (
    <div className="min-h-screen bg-background relative">
      <CloudBackground />
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border/50 bg-background/70 px-6 backdrop-blur-2xl dark:border-white/[0.06] dark:bg-background/60 relative">
        <div className="flex items-center gap-3">
          <img src={logoLight} alt="Fivecloud" className="h-6 w-auto object-contain dark:hidden" />
          <img src={logoDark} alt="Fivecloud" className="hidden h-6 w-auto object-contain dark:block" />
        </div>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8 relative z-[1]">
        <div className="mb-6">
          <Button variant="outline" size="sm" onClick={() => navigate("/")} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" /> Painel Inicial
          </Button>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Acessos de Colaboradores</h1>
              <p className="text-sm text-muted-foreground">
                Personalize individualmente o que cada colaborador pode visualizar
              </p>
            </div>
          </div>
        </div>

        {isAdmin && (
          <div className="mb-6">
            <label className="text-sm font-medium text-muted-foreground mb-1.5 block">Unidade</label>
            <Select value={escolaFilter} onValueChange={setEscolaFilter}>
              <SelectTrigger className="w-full max-w-xs">
                <SelectValue placeholder="Selecione uma escola" />
              </SelectTrigger>
              <SelectContent>
                {escolasAtivas.map((e) => (
                  <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {loadingData ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="p-6 space-y-3">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-32" />
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[1, 2, 3, 4].map((j) => <Skeleton key={j} className="h-10 w-full" />)}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : colaboradores.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="h-12 w-12 text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground">Nenhum colaborador encontrado nas suas unidades.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {colaboradores.map((colab) => (
              <Card key={colab.user_id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle className="text-base">{colab.nome}</CardTitle>
                      <p className="text-xs text-muted-foreground">{colab.email}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-1 sm:mt-0">
                      {colab.roles.map((r) => (
                        <Badge key={r} variant="secondary" className="text-xs">
                          {ROLE_LABELS[r] || r}
                        </Badge>
                      ))}
                      {colab.escola_ids.map((eid) => (
                        <Badge key={eid} variant="outline" className="text-xs">
                          {getEscolaNome(eid)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {PERMISSOES.map((perm) => {
                      const current = modulosState[colab.user_id]?.[perm.key];
                      const isActive = current === true;
                      const isSavingThis = saving === `${colab.user_id}-${perm.key}`;

                      return (
                        <div
                          key={perm.key}
                          className="flex items-center justify-between rounded-lg border border-border/60 bg-card px-4 py-3"
                        >
                          <div className="min-w-0 flex-1 mr-3">
                            <p className="text-sm font-medium truncate">{perm.label}</p>
                            <p className="text-xs text-muted-foreground truncate">{perm.description}</p>
                          </div>
                          <Switch
                            checked={isActive}
                            disabled={isSavingThis}
                            onCheckedChange={(val) => handleToggle(colab.user_id, perm.key, val)}
                          />
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
