import { LayoutDashboard, Building2, Users, Truck, Package, DollarSign, Landmark, BarChart3, ArrowLeft } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useLocation, useNavigate } from "react-router-dom";
import { useSistemaFive } from "@/contexts/SistemaFiveContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

const items = [
  { title: "Dashboard", url: "/sistema-five", icon: LayoutDashboard },
  { title: "Empresas", url: "/sistema-five/empresas", icon: Building2 },
  { title: "Clientes", url: "/sistema-five/clientes", icon: Users },
  { title: "Fornecedores", url: "/sistema-five/fornecedores", icon: Truck },
  { title: "Produtos", url: "/sistema-five/produtos", icon: Package },
  { title: "Financeiro", url: "/sistema-five/financeiro", icon: DollarSign },
  { title: "Contas", url: "/sistema-five/contas", icon: Landmark },
  { title: "Relatórios", url: "/sistema-five/relatorios", icon: BarChart3 },
];

export function SistemaFiveSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const { empresas, empresaSelecionada, setEmpresaSelecionadaId } = useSistemaFive();

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        {!collapsed && empresas.length > 0 && (
          <div className="p-3 border-b border-border">
            <p className="text-xs text-muted-foreground mb-1.5 font-medium">Empresa</p>
            <Select value={empresaSelecionada?.id || ''} onValueChange={setEmpresaSelecionadaId}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {empresas.map(e => (
                  <SelectItem key={e.id} value={e.id}>{e.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <SidebarGroup>
          <SidebarGroupLabel>Sistema Five</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.url === "/sistema-five"}
                      className="hover:bg-muted/50"
                      activeClassName="bg-muted text-primary font-medium"
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-2">
        <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => navigate('/franchising')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {!collapsed && "Voltar"}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
