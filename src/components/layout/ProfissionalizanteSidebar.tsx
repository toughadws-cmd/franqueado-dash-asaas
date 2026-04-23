import { Home, BookOpen, Users, Calendar, DollarSign, BarChart3, ArrowLeft, LogOut } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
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

const items = [
  { title: "Dashboard", url: "/profissionalizante", icon: Home, end: true },
  { title: "Cursos", url: "/profissionalizante/cursos", icon: BookOpen },
  { title: "Alunos", url: "/profissionalizante/alunos", icon: Users },
  { title: "Turmas", url: "/profissionalizante/turmas", icon: Calendar },
  { title: "Financeiro", url: "/profissionalizante/financeiro", icon: DollarSign },
  { title: "Relatórios", url: "/profissionalizante/relatorios", icon: BarChart3 },
];

export function ProfissionalizanteSidebar() {
  const { profile, signOut, isAdmin, isFranqueado } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  const getInitials = (name: string) =>
    name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <Sidebar className="border-r-0">
      <SidebarHeader className="border-b border-sidebar-border/50 p-4">
        <div className="flex items-center justify-center">
          <img src={logoImg} alt="Fivecloud" className="h-6 w-auto object-contain dark:hidden" loading="eager" />
          <img src={logoDarkImg} alt="Fivecloud" className="hidden h-6 w-auto object-contain dark:block" loading="eager" />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <div className="px-3 py-2">
              <Button variant="outline" size="sm" className="w-full gap-2" onClick={() => navigate("/")}>
                <ArrowLeft className="h-4 w-4" />
                Painel Inicial
              </Button>
            </div>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs uppercase tracking-wider text-sidebar-foreground/60">
            Profissionalizante
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.end}
                      className="flex items-center gap-3 rounded-lg px-3 py-2 text-sidebar-foreground/70 transition-all hover:bg-sidebar-accent/80 hover:text-sidebar-accent-foreground"
                      activeClassName="bg-primary/10 font-medium text-primary dark:bg-primary/15 dark:text-primary"
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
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
            onClick={() => navigate("/configuracoes")}
            className="flex flex-1 items-center gap-3 overflow-hidden text-left hover:opacity-80 transition-opacity"
          >
            <Avatar className="h-9 w-9">
              <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.nome || "Usuário"} />
              <AvatarFallback className="bg-primary text-sm text-primary-foreground">
                {profile?.nome ? getInitials(profile.nome) : "U"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 overflow-hidden">
              <p className="truncate text-sm font-medium text-sidebar-foreground">{profile?.nome || "Usuário"}</p>
              <p className="truncate text-xs text-sidebar-foreground/60">
                {isAdmin ? "Administrador" : isFranqueado ? "Franqueado" : "Usuário"}
              </p>
            </div>
          </button>
          <Button variant="ghost" size="icon" onClick={handleSignOut} className="h-8 w-8 text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
