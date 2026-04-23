import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { SistemaFiveSidebar } from "./SistemaFiveSidebar";
import { SistemaFiveProvider } from "@/contexts/SistemaFiveContext";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

export function SistemaFiveLayout({ children }: { children: React.ReactNode }) {
  const { isSuperAdmin, loading } = useAuth();

  if (loading) return null;
  if (!isSuperAdmin) return <Navigate to="/" replace />;

  return (
    <SistemaFiveProvider>
      <SidebarProvider>
        <div className="min-h-screen flex w-full bg-background">
          <SistemaFiveSidebar />
          <div className="flex-1 flex flex-col min-w-0">
            <header className="h-12 flex items-center border-b border-border px-4 shrink-0">
              <SidebarTrigger className="mr-3" />
              <h1 className="text-sm font-semibold text-foreground">Sistema Five</h1>
            </header>
            <main className="flex-1 overflow-auto p-4 md:p-6">
              {children}
            </main>
          </div>
        </div>
      </SidebarProvider>
    </SistemaFiveProvider>
  );
}
