import {
  Network,
  MessageSquareHeart,
  ShoppingBag,
  TreePine,
  Palette,
  Bell,
  CreditCard,
  BarChart3,
  BookOpen,
  ClipboardList,
  Gift,
  GraduationCap,
  Package,
  FileText,
  ArrowLeft,
  LogOut,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useNewDevicesCount } from "@/hooks/useNewDevicesCount";
import { useDemandasPendentes } from "@/hooks/useDemandasPendentes";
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

const menuItems = [
  { title: "Painel Franchising", url: "/franchising", icon: Network },
  { title: "NPS do Aluno", url: "/franchising/nps-alunos", icon: MessageSquareHeart },
  { title: "Loja de Pontos", url: "/franchising/loja-pontos", icon: ShoppingBag },
  { title: "Estrutura Pedagógica", url: "/franchising/estrutura", icon: TreePine },
  { title: "Editor de Cursos", url: "/franchising/editor-cursos", icon: Palette },
  { title: "Notificações", url: "/franchising/notificacoes", icon: Bell },
  { title: "FiveCard", url: "/franchising/fivecard", icon: CreditCard },
  { title: "Pedidos de Livros", url: "/franchising/pedidos-livros", icon: BookOpen },
  { title: "Ranking Escolas", url: "/franchising/ranking-escolas", icon: BarChart3 },
  { title: "Demandas Sistema", url: "/franchising/demandas", icon: ClipboardList },
  { title: "Estoque", url: "/franchising/estoque", icon: Package },
  { title: "Prêmios e Brindes", url: "/franchising/premios-brindes", icon: Gift },
  { title: "Tutoriais", url: "/franchising/tutoriais", icon: GraduationCap },
  { title: "Relatório Matrículas", url: "/franchising/relatorio-matriculas", icon: FileText },
];

export function FranchisingSidebar() {
  const { profile, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { data: newDevicesCount = 0 } = useNewDevicesCount(isAdmin);
  const { data: demandasPendentes = 0 } = useDemandasPendentes();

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
            Menu Franchising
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
                      end={item.url === "/franchising"}
                    >
                      <item.icon className="h-4.5 w-4.5" />
                      <span className="flex-1">{item.title}</span>
                      {item.title === "Notificações" && newDevicesCount > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">
                          {newDevicesCount > 99 ? "99+" : newDevicesCount}
                        </span>
                      )}
                      {item.title === "Demandas Sistema" && demandasPendentes > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">
                          {demandasPendentes > 99 ? "99+" : demandasPendentes}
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
              <p className="truncate text-xs text-sidebar-foreground/60">Administrador</p>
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
