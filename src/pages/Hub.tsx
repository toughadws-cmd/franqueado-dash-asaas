import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { CloudBackground } from "@/components/ui/cloud-background";
import { useAuth } from "@/contexts/AuthContext";
import { useImpersonation } from "@/contexts/ImpersonationContext";
import { useEscolaModulos } from "@/hooks/useEscolaModulos";
import { supabase } from "@/integrations/supabase/client";
import {
  BarChart3,
  BookOpenCheck,
  Building2,
  Network,
  Users,
  Star,
  ShoppingCart,
  LogOut,
  Palette,
  Newspaper,
  Eye,
  X,
  GraduationCap,
  Briefcase,
} from "lucide-react";
import HighlightCard from "@/components/ui/highlight-card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ThemeToggle";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import logoImg from "@/assets/logo.png";
import logoDarkImg from "@/assets/logo-dark.png";
import { InstallPWAPrompt } from "@/components/pwa/InstallPWAPrompt";

interface ModuleCard {
  title: string;
  description: string;
  icon?: React.ElementType;
  url: string;
  roles: string[];
  color: string;
  modulo?: string | null;
  hidden?: boolean;
  superAdminOnly?: boolean;
}

const modules: ModuleCard[] = [
  { title: "Matricloud", description: "Matrículas, CRM, ranking e comercial", icon: BarChart3, url: "/dashboard", roles: ["admin", "franqueado", "consultor"], color: "from-primary/20 to-primary/5" },
  { title: "Pedagógico", description: "Turmas, presenças e análises", icon: BookOpenCheck, url: "/pedagogico", roles: ["admin", "franqueado", "professor", "coordenador_pedagogico"], color: "from-emerald-500/20 to-emerald-500/5", modulo: "pedagogico" },
  { title: "Administrativo", description: "Financeiro, receitas e despesas", icon: Building2, url: "/administrativo", roles: ["admin", "franqueado", "adm"], color: "from-amber-500/20 to-amber-500/5", modulo: "administrativo" },
  { title: "Franchising", description: "Gestão de franqueados", icon: Network, url: "/franchising", roles: ["admin"], color: "from-violet-500/20 to-violet-500/5" },
  { title: "Colaboradores", description: "Gerencie sua equipe", icon: Users, url: "/consultores", roles: ["franqueado"], color: "from-sky-500/20 to-sky-500/5" },
  { title: "Área do Franqueado", description: "Acessos, pontos, diagnóstico e loja", icon: Briefcase, url: "/area-franqueado", roles: ["franqueado"], color: "from-cyan-500/20 to-cyan-500/5" },
  { title: "Loja de Pedidos", description: "Pedidos com valores em R$", icon: ShoppingCart, url: "/loja-pedidos", roles: ["admin"], color: "from-orange-500/20 to-orange-500/5", superAdminOnly: true },
  { title: "Pedidos Admin", description: "Gerenciar produtos e pedidos", icon: ShoppingCart, url: "/pedidos-admin", roles: ["admin"], color: "from-orange-500/20 to-orange-500/5", superAdminOnly: true },
  { title: "Sistema Five", description: "Gestão financeira completa", icon: Building2, url: "/sistema-five", roles: ["admin"], color: "from-indigo-500/20 to-indigo-500/5" },
  { title: "Marketing", description: "Peças gráficas e templates", icon: Palette, url: "/marketing", roles: ["admin"], color: "from-fuchsia-500/20 to-fuchsia-500/5" },
  { title: "Blog da Firma", description: "Matérias e reportagens", icon: Newspaper, url: "/blog", roles: ["admin", "franqueado", "consultor", "professor", "coordenador_pedagogico", "adm"], color: "from-teal-500/20 to-teal-500/5" },
  { title: "Profissionalizante", description: "Cursos profissionalizantes completos", icon: GraduationCap, url: "/profissionalizante", roles: ["franqueado", "adm"], color: "from-indigo-500/20 to-indigo-500/5", modulo: "profissionalizante" },
  { title: "Tutoriais", description: "Aprenda a usar o sistema", icon: GraduationCap, url: "/tutoriais", roles: ["admin", "franqueado", "consultor", "professor", "coordenador_pedagogico", "adm"], color: "from-lime-500/20 to-lime-500/5" },
];

export default function Hub() {
  const { user, profile, signOut, loading, dataLoaded, isAdmin, isFranqueado, isConsultor, isProfessor, isCoordenadorPedagogico, isAdm, isSuperAdmin } = useAuth();
  const { isImpersonating, startImpersonation, stopImpersonation } = useImpersonation();
  const navigate = useNavigate();
  const { hasModulo, loading: modulosLoading } = useEscolaModulos();

  const [selectedRole, setSelectedRole] = useState<string>("");
  const [selectedEscola, setSelectedEscola] = useState<string>("");
  const [escolas, setEscolas] = useState<{ id: string; nome: string }[]>([]);
  const [escolasLoading, setEscolasLoading] = useState(false);

  // Fetch all escolas for super admin selector
  useEffect(() => {
    if (!isSuperAdmin) return;
    setEscolasLoading(true);
    supabase.from('escolas').select('id, nome').eq('ativa', true).order('nome').then(({ data }) => {
      setEscolas(data || []);
      setEscolasLoading(false);
    });
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth", { replace: true });
    }
  }, [user, loading, navigate]);

  if (loading || !dataLoaded || modulosLoading) return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  // Whitelist: consultor (who is not admin/franqueado) only sees Matricloud and Blog
  const consultorWhitelist = ["/dashboard", "/blog", "/tutoriais"];
  const isConsultorOnly = isConsultor && !isAdmin && !isFranqueado && !isAdm && !isProfessor && !isCoordenadorPedagogico;

  const visibleModules = modules.filter((m) => {
    if (m.hidden) return false;
    if (m.superAdminOnly && !isSuperAdmin) return false;
    // Consultor-only: strict whitelist
    if (isConsultorOnly && !consultorWhitelist.includes(m.url)) return false;
    // Block administrativo for professor, consultor, coordenador even with hasModulo
    if (m.modulo === 'administrativo' && !isFranqueado && !hasModulo('administrativo') && (isProfessor || isConsultor || isCoordenadorPedagogico)) return false;
    if (m.modulo && hasModulo(m.modulo)) return true;

    let hasRoleAccess = false;
    if (isAdmin) hasRoleAccess = true;
    else if (isFranqueado && m.roles.includes("franqueado")) hasRoleAccess = true;
    else if (isConsultor && m.roles.includes("consultor")) hasRoleAccess = true;
    else if (isProfessor && m.roles.includes("professor")) hasRoleAccess = true;
    else if (isCoordenadorPedagogico && m.roles.includes("coordenador_pedagogico")) hasRoleAccess = true;
    else if (isAdm && m.roles.includes("adm")) hasRoleAccess = true;

    if (!hasRoleAccess) return false;
    if (m.modulo && !hasModulo(m.modulo)) return false;
    return true;
  });

  const getInitials = (name: string) =>
    name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <div className="min-h-screen bg-background relative">
      <InstallPWAPrompt />
      <CloudBackground />
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border/50 bg-background/70 px-6 backdrop-blur-2xl dark:border-white/[0.06] dark:bg-background/60 relative">
        <div className="flex items-center gap-3">
          <img src={logoImg} alt="Fivecloud" className="h-6 w-auto object-contain dark:hidden" loading="eager" fetchPriority="high" />
          <img src={logoDarkImg} alt="Fivecloud" className="hidden h-6 w-auto object-contain dark:block" loading="eager" fetchPriority="high" />
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <button
            onClick={() => navigate("/configuracoes")}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted transition-colors"
          >
            <Avatar className="h-8 w-8">
              <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.nome || "Usuário"} />
              <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                {profile?.nome ? getInitials(profile.nome) : "U"}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-medium text-foreground hidden sm:inline">{profile?.nome}</span>
          </button>
          <Button variant="ghost" size="icon" onClick={handleSignOut} className="h-8 w-8 text-muted-foreground">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10 relative z-[1]">
        {/* Super Admin Impersonation Selector */}
        {isSuperAdmin && !isImpersonating && (
          <div className="mb-6 rounded-xl border border-border/60 bg-card/80 p-4 backdrop-blur-sm">
            <div className="flex items-center gap-2 mb-3 text-sm font-medium text-muted-foreground">
              <Eye className="h-4 w-4" />
              <span>Visualizar como...</span>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[160px]">
                <label className="text-xs text-muted-foreground mb-1 block">Cargo</label>
                <Select value={selectedRole} onValueChange={setSelectedRole}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Selecione o cargo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="franqueado">Franqueado</SelectItem>
                    <SelectItem value="consultor">Consultor</SelectItem>
                    <SelectItem value="professor">Professor</SelectItem>
                    <SelectItem value="coordenador_pedagogico">Coord. Pedagógico</SelectItem>
                    <SelectItem value="adm">ADM</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs text-muted-foreground mb-1 block">Escola</label>
                <Select value={selectedEscola} onValueChange={setSelectedEscola} disabled={escolasLoading}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder={escolasLoading ? "Carregando..." : "Selecione a escola"} />
                  </SelectTrigger>
                  <SelectContent>
                    {escolas.map((e) => (
                      <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                size="sm"
                disabled={!selectedRole || !selectedEscola}
                onClick={() => {
                  startImpersonation(selectedRole as any, selectedEscola);
                }}
                className="h-9 gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" />
                Ativar
              </Button>
            </div>
          </div>
        )}

        {isImpersonating && (
          <div className="mb-6 flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={stopImpersonation} className="gap-1.5">
              <X className="h-3.5 w-3.5" />
              Sair do modo simulação
            </Button>
          </div>
        )}

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">
            {new Date().getHours() < 12 ? "Bom dia" : new Date().getHours() < 18 ? "Boa tarde" : "Boa noite"}, {profile?.nome?.split(" ")[0] || "Usuário"}
          </h1>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleModules.map((mod) => (
            <HighlightCard
              key={mod.title}
              title={mod.title}
              description={mod.description}
              icon={mod.icon ? <mod.icon className="h-6 w-6" /> : undefined}
              onClick={() => navigate(mod.url)}
            />
          ))}
        </div>
      </main>
    </div>
  );
}
