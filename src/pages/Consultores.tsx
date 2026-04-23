import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Users, Building2, Plus, Pencil, ArrowLeft, Shield } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useEscolaModulos } from "@/hooks/useEscolaModulos";
import { CloudBackground } from "@/components/ui/cloud-background";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTheme } from "next-themes";
import logoLight from "@/assets/logo.png";
import logoDark from "@/assets/logo-dark.png";
import { useEscolas } from "@/hooks/useEscolas";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";

const ROLE_LABELS: Record<string, string> = {
  consultor: 'Comercial',
  professor: 'Professor',
  coordenador_pedagogico: 'Coord. Pedagógico',
  adm: 'ADM',
  franqueado: 'Franqueado',
  admin: 'Administrador',
};

const ROLE_OPTIONS = [
  { value: 'comercial', label: 'Comercial' },
  { value: 'professor', label: 'Professor' },
  { value: 'coordenador_pedagogico', label: 'Coord. Pedagógico' },
  { value: 'adm', label: 'ADM' },
];

interface ConsultorProfile {
  user_id: string;
  nome: string;
  email: string;
  aprovado: boolean;
  ativo: boolean;
  escola_ids: string[];
  roles: string[];
  data_nascimento: string | null;
  data_admissao: string | null;
}

export default function Consultores() {
  const navigate = useNavigate();
  const { user, loading, isFranqueado, isAdmin, escolaIds } = useAuth();
  const { escolas } = useEscolas();
  const { fetchUserModulos, setUserModulo } = useEscolaModulos();
  const { resolvedTheme } = useTheme();
  const logoImg = resolvedTheme === 'dark' ? logoDark : logoLight;
  const [consultores, setConsultores] = useState<ConsultorProfile[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [filterEscola, setFilterEscola] = useState<string>("all");

  // Register dialog
  const [showRegister, setShowRegister] = useState(false);
  const [regNome, setRegNome] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regRoles, setRegRoles] = useState<string[]>([]);
  const [regEscola, setRegEscola] = useState("");
  const [registering, setRegistering] = useState(false);

  // Manage dialog
  const [selectedColaborador, setSelectedColaborador] = useState<ConsultorProfile | null>(null);
  const [manageRoles, setManageRoles] = useState<string[]>([]);
  const [manageName, setManageName] = useState("");
  const [manageDataNascimento, setManageDataNascimento] = useState("");
  const [manageDataAdmissao, setManageDataAdmissao] = useState("");
  const [manageModulos, setManageModulos] = useState<Record<string, boolean>>({
    matricloud: true,
    pedagogico: true,
    administrativo: true,
    info_confidencial: false,
  });
  const [saving, setSaving] = useState(false);

  const availableEscolas = escolas.filter(e => e.ativa && (isAdmin || escolaIds.includes(e.id)));

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth", { replace: true });
      return;
    }
    if (!loading && user && !isFranqueado && !isAdmin) navigate("/dashboard", { replace: true });
  }, [user, loading, isFranqueado, isAdmin]);

  useEffect(() => {
    fetchConsultores();
  }, [escolaIds, isAdmin]);

  const fetchConsultores = async () => {
    setLoadingData(true);
    try {
      const targetEscolaIds = isAdmin ? [] : escolaIds;
      let userIdsQuery = supabase.from("usuario_escolas").select("user_id, escola_id");
      if (targetEscolaIds.length > 0) {
        userIdsQuery = userIdsQuery.in("escola_id", targetEscolaIds);
      }
      const { data: escolaUsers } = await userIdsQuery;
      if (!escolaUsers || escolaUsers.length === 0) {
        setConsultores([]);
        setLoadingData(false);
        return;
      }

      const userEscolasMap = new Map<string, string[]>();
      escolaUsers.forEach(eu => {
        const existing = userEscolasMap.get(eu.user_id) || [];
        existing.push(eu.escola_id);
        userEscolasMap.set(eu.user_id, existing);
      });
      const userIds = Array.from(userEscolasMap.keys());

      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, nome, email, aprovado, ativo, data_nascimento, data_admissao")
        .in("user_id", userIds)
        .order("nome");

      const { data: rolesData } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("user_id", userIds);

      const userRolesMap = new Map<string, string[]>();
      rolesData?.forEach(r => {
        const existing = userRolesMap.get(r.user_id) || [];
        existing.push(r.role);
        userRolesMap.set(r.user_id, existing);
      });

      if (profiles) {
        setConsultores(
          profiles.map(p => ({
            ...p,
            data_nascimento: (p as any).data_nascimento || null,
            data_admissao: (p as any).data_admissao || null,
            escola_ids: userEscolasMap.get(p.user_id) || [],
            roles: userRolesMap.get(p.user_id) || [],
          }))
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingData(false);
    }
  };

  const toggleAprovado = async (userId: string, current: boolean) => {
    const { error } = await supabase
      .from("profiles")
      .update({ aprovado: !current } as any)
      .eq("user_id", userId);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: !current ? "Colaborador aprovado!" : "Colaborador desaprovado." });
    fetchConsultores();
  };

  const toggleAtivo = async (userId: string, current: boolean) => {
    const { error } = await supabase
      .from("profiles")
      .update({ ativo: !current } as any)
      .eq("user_id", userId);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: !current ? "Colaborador ativado!" : "Colaborador desativado." });
    fetchConsultores();
  };

  const handleRegister = async () => {
    if (!regNome || !regEmail || regRoles.length === 0 || !regEscola) {
      toast({ title: "Preencha todos os campos e selecione ao menos uma função", variant: "destructive" });
      return;
    }
    setRegistering(true);
    try {
      const roleMap: Record<string, string> = {
        comercial: "consultor",
        professor: "professor",
        coordenador_pedagogico: "coordenador_pedagogico",
        adm: "adm",
      };
      // Create user with first role via edge function
      const firstRole = regRoles[0];
      const res = await supabase.functions.invoke("create-collaborator", {
        body: { nome: regNome, email: regEmail, role: firstRole, escola_id: regEscola },
      });
      if (res.error || res.data?.error) {
        toast({ title: "Erro", description: res.data?.error || res.error?.message, variant: "destructive" });
        return;
      }
      // Insert additional roles if any
      if (regRoles.length > 1 && res.data?.user_id) {
        const additionalRoles = regRoles.slice(1).map(r => ({
          user_id: res.data.user_id,
          role: roleMap[r] || r,
        }));
        await supabase.from("user_roles").insert(additionalRoles as any);
      }
      toast({ title: "Colaborador cadastrado!", description: `Senha padrão: five123` });
      setShowRegister(false);
      setRegNome(""); setRegEmail(""); setRegRoles([]); setRegEscola("");
      fetchConsultores();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setRegistering(false);
    }
  };

  const handleSaveColaborador = async () => {
    if (!selectedColaborador || manageRoles.length === 0) {
      toast({ title: "Selecione ao menos uma função", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      // Update profile (name + dates)
      const profileUpdate: any = { nome: manageName };
      if (manageDataNascimento) profileUpdate.data_nascimento = manageDataNascimento;
      else profileUpdate.data_nascimento = null;
      if (manageDataAdmissao) profileUpdate.data_admissao = manageDataAdmissao;
      else profileUpdate.data_admissao = null;

      await supabase
        .from("profiles")
        .update(profileUpdate)
        .eq("user_id", selectedColaborador.user_id);

      // Delete existing roles (except franqueado/admin)
      const { data: existingRoles } = await supabase
        .from("user_roles")
        .select("id, role")
        .eq("user_id", selectedColaborador.user_id);

      const rolesToDelete = (existingRoles || []).filter(
        r => !['admin', 'franqueado'].includes(r.role)
      );

      if (rolesToDelete.length > 0) {
        const { error: deleteError } = await supabase
          .from("user_roles")
          .delete()
          .in("id", rolesToDelete.map(r => r.id));

        if (deleteError) {
          toast({ title: "Erro ao remover funções anteriores", description: deleteError.message, variant: "destructive" });
          setSaving(false);
          return;
        }
      }

      // Map frontend roles to db roles and insert all
      const roleMap: Record<string, string> = {
        comercial: "consultor",
        professor: "professor",
        coordenador_pedagogico: "coordenador_pedagogico",
        adm: "adm",
      };

      const roleInserts = manageRoles.map(r => ({
        user_id: selectedColaborador.user_id,
        role: roleMap[r] || r,
      }));

      const { error: insertError } = await supabase
        .from("user_roles")
        .insert(roleInserts as any);

      if (insertError) {
        toast({ title: "Erro ao atribuir funções", description: insertError.message, variant: "destructive" });
        setSaving(false);
        return;
      }

      // Save module permissions
      const moduloKeys = ['matricloud', 'pedagogico', 'administrativo', 'info_confidencial'];
      await Promise.all(
        moduloKeys.map(mod => {
          const defaultValue = mod === 'info_confidencial' ? false : true;
          return setUserModulo(selectedColaborador.user_id, mod, manageModulos[mod] ?? defaultValue);
        })
      );

      toast({ title: "Colaborador atualizado!" });
      setSelectedColaborador(null);
      fetchConsultores();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const escolaMap = new Map(escolas.map(e => [e.id, e.nome]));

  const filtered = filterEscola === "all"
    ? consultores
    : consultores.filter(c => c.escola_ids.includes(filterEscola));

  // Map db roles to frontend keys for manage dialog
  const getEditableRoles = (roles: string[]): string[] => {
    const reverseMap: Record<string, string> = {
      consultor: "comercial",
      professor: "professor",
      coordenador_pedagogico: "coordenador_pedagogico",
      adm: "adm",
    };
    return roles.map(r => reverseMap[r]).filter(Boolean) as string[];
  };

  const openManageDialog = async (c: ConsultorProfile) => {
    setSelectedColaborador(c);
    setManageRoles(getEditableRoles(c.roles));
    setManageName(c.nome);
    setManageDataNascimento(c.data_nascimento || "");
    setManageDataAdmissao(c.data_admissao || "");
    // Load user module permissions
    try {
      const userMods = await fetchUserModulos(c.user_id);
      const defaults: Record<string, boolean> = { matricloud: true, pedagogico: true, administrativo: true, info_confidencial: false };
      userMods.forEach(m => { defaults[m.modulo] = m.ativo; });
      setManageModulos(defaults);
    } catch {
      setManageModulos({ matricloud: true, pedagogico: true, administrativo: true, info_confidencial: false });
    }
  };

  const StandaloneHeader = () => (
    <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-border/50 bg-background/70 px-4 backdrop-blur-2xl dark:border-white/[0.06] dark:bg-background/60">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-1.5">
           <ArrowLeft className="h-4 w-4" />
           Painel Inicial
        </Button>
        <img src={logoImg} alt="Fivecloud" className="h-7" loading="eager" fetchPriority="high" />
      </div>
      <ThemeToggle />
    </header>
  );

  if (loading || loadingData) {
    return (
      <div className="flex h-screen flex-col bg-background">
        <StandaloneHeader />
        <div className="flex flex-1 items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background relative">
      <CloudBackground />
      <StandaloneHeader />
      <main className="flex-1 overflow-auto p-4 sm:p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Users className="h-6 w-6 text-primary" />
              Gestão de Colaboradores
            </h1>
            <p className="text-sm text-muted-foreground">Gerencie os colaboradores das suas escolas</p>
          </div>
          <Button onClick={() => setShowRegister(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Cadastrar Colaborador
          </Button>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Filtrar por Escola</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={filterEscola} onValueChange={setFilterEscola}>
              <SelectTrigger className="w-full sm:w-[300px]">
                <SelectValue placeholder="Todas as escolas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as escolas</SelectItem>
                {availableEscolas.map(e => (
                  <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Função</TableHead>
                  <TableHead>Escolas</TableHead>
                  <TableHead className="text-center">Aprovado</TableHead>
                  <TableHead className="text-center">Ativo</TableHead>
                  <TableHead className="text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      Nenhum colaborador encontrado
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map(c => (
                    <TableRow key={c.user_id} className="cursor-pointer hover:bg-muted/50">
                      <TableCell className="font-medium">{c.nome}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">{c.email}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {c.roles.map(role => (
                            <Badge key={role} variant="outline" className="text-[10px]">
                              {ROLE_LABELS[role] || role}
                            </Badge>
                          ))}
                          {c.roles.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {c.escola_ids.map(eid => (
                            <Badge key={eid} variant="outline" className="text-[10px] gap-1">
                              <Building2 className="h-2.5 w-2.5" />
                              {escolaMap.get(eid) || "—"}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center">
                          <Switch
                            checked={c.aprovado}
                            onCheckedChange={() => toggleAprovado(c.user_id, c.aprovado)}
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center">
                          <Switch
                            checked={c.ativo}
                            onCheckedChange={() => toggleAtivo(c.user_id, c.ativo)}
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openManageDialog(c)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Register Dialog */}
      <Dialog open={showRegister} onOpenChange={setShowRegister}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cadastrar Colaborador</DialogTitle>
            <DialogDescription>
              O colaborador receberá a senha padrão <strong>five123</strong> e poderá alterá-la nas Configurações após o primeiro acesso.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input value={regNome} onChange={e => setRegNome(e.target.value)} placeholder="Nome completo" />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)} placeholder="email@exemplo.com" />
            </div>
            <div className="space-y-2">
              <Label>Funções</Label>
              <div className="space-y-2 rounded-md border p-3">
                {ROLE_OPTIONS.map(r => (
                  <div key={r.value} className="flex items-center gap-2">
                    <Checkbox
                      id={`reg-role-${r.value}`}
                      checked={regRoles.includes(r.value)}
                      onCheckedChange={(checked) => {
                        setRegRoles(prev =>
                          checked ? [...prev, r.value] : prev.filter(v => v !== r.value)
                        );
                      }}
                    />
                    <Label htmlFor={`reg-role-${r.value}`} className="text-sm cursor-pointer">{r.label}</Label>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Escola</Label>
              <Select value={regEscola} onValueChange={setRegEscola}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a escola" />
                </SelectTrigger>
                <SelectContent>
                  {availableEscolas.map(e => (
                    <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRegister(false)}>Cancelar</Button>
            <Button onClick={handleRegister} disabled={registering}>
              {registering ? "Cadastrando..." : "Cadastrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Dialog */}
      <Dialog open={!!selectedColaborador} onOpenChange={(open) => !open && setSelectedColaborador(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gerenciar Colaborador</DialogTitle>
            <DialogDescription>{selectedColaborador?.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input value={manageName} onChange={e => setManageName(e.target.value)} placeholder="Nome completo" />
            </div>
            <div className="space-y-2">
              <Label>Data de Nascimento</Label>
              <Input type="date" value={manageDataNascimento} onChange={e => setManageDataNascimento(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Data de Admissão</Label>
              <Input type="date" value={manageDataAdmissao} onChange={e => setManageDataAdmissao(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Funções</Label>
              <div className="space-y-2 rounded-md border p-3">
                {ROLE_OPTIONS.map(r => (
                  <div key={r.value} className="flex items-center gap-2">
                    <Checkbox
                      id={`manage-role-${r.value}`}
                      checked={manageRoles.includes(r.value)}
                      onCheckedChange={(checked) => {
                        setManageRoles(prev =>
                          checked ? [...prev, r.value] : prev.filter(v => v !== r.value)
                        );
                      }}
                    />
                    <Label htmlFor={`manage-role-${r.value}`} className="text-sm cursor-pointer">{r.label}</Label>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label>Aprovado</Label>
              <Switch
                checked={selectedColaborador?.aprovado ?? false}
                onCheckedChange={() => {
                  if (selectedColaborador) {
                    toggleAprovado(selectedColaborador.user_id, selectedColaborador.aprovado);
                    setSelectedColaborador({ ...selectedColaborador, aprovado: !selectedColaborador.aprovado });
                  }
                }}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Ativo</Label>
              <Switch
                checked={selectedColaborador?.ativo ?? false}
                onCheckedChange={() => {
                  if (selectedColaborador) {
                    toggleAtivo(selectedColaborador.user_id, selectedColaborador.ativo);
                    setSelectedColaborador({ ...selectedColaborador, ativo: !selectedColaborador.ativo });
                  }
                }}
              />
            </div>
            <div>
              <Label className="text-muted-foreground text-xs">Escolas vinculadas</Label>
              <div className="flex flex-wrap gap-1 mt-1">
                {selectedColaborador?.escola_ids.map(eid => (
                  <Badge key={eid} variant="outline" className="text-xs gap-1">
                    <Building2 className="h-3 w-3" />
                    {escolaMap.get(eid) || "—"}
                  </Badge>
                ))}
              </div>
            </div>
            <div className="space-y-3 border-t pt-4">
              <Label className="flex items-center gap-2 text-sm font-medium">
                <Shield className="h-4 w-4 text-primary" />
                Permissões de Módulos
              </Label>
              <p className="text-xs text-muted-foreground">Desmarque para restringir o acesso do colaborador a módulos específicos.</p>
              {[
                { key: 'matricloud', label: 'Matricloud' },
                { key: 'pedagogico', label: 'Pedagógico' },
                { key: 'administrativo', label: 'Administrativo' },
              ].map(mod => (
                <div key={mod.key} className="flex items-center gap-2">
                  <Checkbox
                    id={`mod-${mod.key}`}
                    checked={manageModulos[mod.key] ?? true}
                    onCheckedChange={(checked) =>
                      setManageModulos(prev => ({ ...prev, [mod.key]: !!checked }))
                    }
                  />
                  <Label htmlFor={`mod-${mod.key}`} className="text-sm cursor-pointer">{mod.label}</Label>
                </div>
              ))}
            </div>
            <div className="space-y-3 border-t pt-4">
              <Label className="flex items-center gap-2 text-sm font-medium">
                <Shield className="h-4 w-4 text-accent-foreground" />
                Permissões Especiais
              </Label>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="perm-info-confidencial"
                  checked={manageModulos['info_confidencial'] ?? false}
                  onCheckedChange={(checked) =>
                    setManageModulos(prev => ({ ...prev, info_confidencial: !!checked }))
                  }
                />
                <Label htmlFor="perm-info-confidencial" className="text-sm cursor-pointer">
                  Acesso a informações confidenciais (valores financeiros, lucro, margem)
                </Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedColaborador(null)}>Fechar</Button>
            <Button onClick={handleSaveColaborador} disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
    </div>
  );
}
