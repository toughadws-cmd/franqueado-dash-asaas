import {
  Home,
  BookOpen,
  RefreshCw,
  Users,
  BarChart3,
  ArrowLeft,
  LogOut,
  ClipboardCheck,
  FileBarChart,
  Trophy,
  MessageSquare,
  Headphones,
} from "lucide-react";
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
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useChamadosPendentesCount } from "@/hooks/useChamadosPendentesCount";
import logoImg from "@/assets/logo.png";
import logoDarkImg from "@/assets/logo-dark.png";

const allPedMenuItems = [
  { title: "Dashboard", url: "/pedagogico", icon: Home, professorVisible: true },
  { title: "Turmas", url: "/pedagogico/turmas", icon: BookOpen, professorVisible: true },
  { title: "Provas", url: "/pedagogico/provas", icon: ClipboardCheck, professorVisible: true },
  { title: "Reposições", url: "/pedagogico/reposicoes", icon: RefreshCw, professorVisible: true },
  { title: "Feedbacks", url: "/pedagogico/feedbacks-alunos", icon: MessageSquare, professorVisible: true },
  { title: "Chamados/Solicitações", url: "/chamados", icon: Headphones, professorVisible: true },
  { title: "Professores", url: "/pedagogico/professores", icon: Users, professorVisible: false },
  { title: "Ranking Professores", url: "/pedagogico/ranking-professores", icon: Trophy, professorVisible: false },
  { title: "Análises", url: "/pedagogico/analises", icon: BarChart3, professorVisible: false },
  { title: "Relatórios", url: "/pedagogico/relatorios", icon: FileBarChart, professorVisible: false },
];

export function PedagogicoSidebar() {
  const { profile, signOut, isAdmin, isFranqueado, isAdm, isCoordenadorPedagogico, isProfessor, escolaIds } = useAuth();
  const navigate = useNavigate();

  // Professor (pedagogico, not coord/adm) sees limited menu
  const isProfessorOnly = isProfessor && !isCoordenadorPedagogico && !isAdmin && !isFranqueado && !isAdm;
  const menuItems = isProfessorOnly
    ? allPedMenuItems.filter(item => item.professorVisible)
    : allPedMenuItems;

  // Count open feedbacks for notification badge
  const { data: openFeedbackCount = 0 } = useQuery({
    queryKey: ['feedback-pedagogico-open-count', escolaIds],
    queryFn: async () => {
      if (!escolaIds?.length) return 0;
      const { count, error } = await supabase
        .from('feedback_pedagogico')
        .select('id', { count: 'exact', head: true })
        .in('escola_id', escolaIds)
        .neq('status', 'resolvido');
      if (error) return 0;
      return count || 0;
    },
    enabled: !isProfessorOnly && escolaIds.length > 0,
  });

  const { data: chamadosPendentes = 0 } = useChamadosPendentesCount();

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
          <img src={logoImg} alt="Fivecloud" className="h-6 w-auto object-contain dark:hidden" loading="eager" fetchPriority="high" />
          <img src={logoDarkImg} alt="Fivecloud" className="hidden h-6 w-auto object-contain dark:block" loading="eager" fetchPriority="high" />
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
            Pedagógico
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      className="flex items-center gap-3 rounded-lg px-3 py-2 text-sidebar-foreground/70 transition-all hover:bg-sidebar-accent/80 hover:text-sidebar-accent-foreground"
                      activeClassName="bg-primary/10 font-medium text-primary dark:bg-primary/15 dark:text-primary"
                      end={item.url === "/pedagogico"}
                    >
                      <item.icon className="h-4.5 w-4.5" />
                      <span>{item.title}</span>
                      {item.title === "Feedbacks" && openFeedbackCount > 0 && (
                        <span className="ml-auto h-2 w-2 rounded-full bg-destructive" />
                      )}
                      {item.title === "Chamados/Solicitações" && chamadosPendentes > 0 && (
                        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">
                          {chamadosPendentes > 99 ? "99+" : chamadosPendentes}
                        </span>
                      )}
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
                {isAdmin ? "Administrador" : isFranqueado ? "Franqueado" : isCoordenadorPedagogico ? "Coord. Pedagógico" : isAdm ? "ADM" : "Professor"}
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