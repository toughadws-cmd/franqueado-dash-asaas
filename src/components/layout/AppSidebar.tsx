import {
  Users,
  LogOut,
  GraduationCap,
  Network,
  Star,
  BookOpenCheck,
  Building2,
  ShieldCheck,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEscolaModulos } from "@/hooks/useEscolaModulos";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import logoImg from "@/assets/logo.png";
import logoDarkImg from "@/assets/logo-dark.png";

export function AppSidebar() {
  const { profile, signOut, isAdmin, isFranqueado, isConsultor, isProfessor, isAdm, isCoordenadorPedagogico } = useAuth();
  const navigate = useNavigate();
  const { hasModulo } = useEscolaModulos();

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  const menuItems = [
    { title: "Franchising", url: "/franchising", icon: Network, roles: ["admin"], modulo: null },
    { title: "Matricloud", url: "/dashboard", icon: GraduationCap, roles: ["admin", "franqueado", "consultor"], modulo: null },
    { title: "Pedagógico", url: "/pedagogico", icon: BookOpenCheck, roles: ["admin", "franqueado", "professor", "coordenador_pedagogico"], modulo: "pedagogico" as const },
    { title: "Administrativo", url: "/administrativo", icon: Building2, roles: ["admin", "franqueado", "adm"], modulo: "administrativo" as const },
    { title: "Colaboradores", url: "/consultores", icon: Users, roles: ["franqueado"], modulo: null },
    { title: "Acessos", url: "/consultores/acessos", icon: ShieldCheck, roles: ["franqueado"], modulo: null },
    { title: "Programa de Pontos", url: "/programa-pontos", icon: Star, roles: ["franqueado"], modulo: null },
  ];

  const getVisibleItems = () => {
    return menuItems.filter((item) => {
      // Block restricted roles from administrativo regardless of modulo permission
      if (item.modulo === 'administrativo' && (isProfessor || isConsultor || isCoordenadorPedagogico) && !isAdmin && !isFranqueado && !isAdm) return false;

      // If item has a modulo gate and user has explicit access, show it regardless of role
      if (item.modulo && hasModulo(item.modulo)) return true;

      // Role check
      let hasRoleAccess = false;
      if (isAdmin) hasRoleAccess = true;
      else if (isFranqueado && item.roles.includes("franqueado")) hasRoleAccess = true;
      else if (isConsultor && item.roles.includes("consultor")) hasRoleAccess = true;
      else if (isProfessor && item.roles.includes("professor")) hasRoleAccess = true;
      else if (isCoordenadorPedagogico && item.roles.includes("coordenador_pedagogico")) hasRoleAccess = true;
      else if (isAdm && item.roles.includes("adm")) hasRoleAccess = true;

      if (!hasRoleAccess) return false;

      // For items without modulo gate, role access is sufficient
      if (item.modulo && !hasModulo(item.modulo)) return false;

      return true;
    });
  };

  const getInitials = (name: string) => {
    return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  };

  return (
    <Sidebar className="border-r-0">
      <SidebarHeader className="border-b border-sidebar-border/50 p-4">
        <div className="flex items-center justify-center">
          <img src={logoImg} alt="Fivecloud" className="h-6 w-auto object-contain dark:hidden" loading="eager" fetchPriority="high" />
          <img src={logoDarkImg} alt="Fivecloud" className="hidden h-6 w-auto object-contain dark:block" loading="eager" fetchPriority="high" />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs uppercase tracking-wider text-sidebar-foreground/60">Menu Principal</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {getVisibleItems().map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      className="flex items-center gap-3 rounded-lg px-3 py-2 text-sidebar-foreground/70 transition-all hover:bg-sidebar-accent/80 hover:text-sidebar-accent-foreground"
                      activeClassName="bg-primary/10 font-medium text-primary dark:bg-primary/15 dark:text-primary"
                    >
                      <item.icon className="h-4.5 w-4.5" />
                      <span className="flex-1">{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4">
        <div className="flex items-center gap-3 rounded-xl bg-sidebar-accent/50 p-3 backdrop-blur-sm dark:border dark:border-white/[0.06] dark:bg-white/[0.04]">
          <button
            onClick={() => navigate('/configuracoes')}
            className="flex flex-1 items-center gap-3 overflow-hidden text-left hover:opacity-80 transition-opacity"
          >
            <Avatar className="h-9 w-9">
              <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.nome || 'Usuário'} />
              <AvatarFallback className="bg-primary text-sm text-primary-foreground">
                {profile?.nome ? getInitials(profile.nome) : "U"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 overflow-hidden">
              <p className="truncate text-sm font-medium text-sidebar-foreground">{profile?.nome || "Usuário"}</p>
              <p className="truncate text-xs text-sidebar-foreground/60">
                {isAdmin ? "Administrador" : isFranqueado ? "Franqueado" : isAdm ? "ADM" : isCoordenadorPedagogico ? "Coord. Pedagógico" : isProfessor ? "Professor" : "Comercial"}
              </p>
            </div>
          </button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleSignOut}
            className="h-8 w-8 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}