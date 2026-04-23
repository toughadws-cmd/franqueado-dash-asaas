import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { ProfissionalizanteSidebar } from './ProfissionalizanteSidebar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { useAuth } from '@/contexts/AuthContext';
import { CloudBackground } from '@/components/ui/cloud-background';

interface Props { children: ReactNode }

export function ProfissionalizanteLayout({ children }: Props) {
  const { hasModulo, loading } = useEscolaModulos();
  const { isAdmin } = useAuth();

  if (!loading && !isAdmin && !hasModulo('profissionalizante')) {
    return <Navigate to="/" replace />;
  }

  return (
    <SidebarProvider>
      <CloudBackground />
      <div className="flex h-screen w-full overflow-hidden relative z-[1]">
        <ProfissionalizanteSidebar />
        <main className="flex-1 overflow-y-auto flex flex-col" style={{ WebkitOverflowScrolling: 'touch' }}>
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-border/50 bg-background/70 px-4 backdrop-blur-sm dark:border-white/[0.06] dark:bg-background/60">
            <div className="flex items-center gap-1">
              <SidebarTrigger className="-ml-1" />
            </div>
            <div className="flex items-center gap-1">
              <ThemeToggle />
            </div>
          </header>
          <div className="flex-1 overflow-auto p-4 sm:p-6">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
