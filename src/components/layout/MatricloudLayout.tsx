import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { MatricloudSidebar } from './MatricloudSidebar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { CloudBackground } from '@/components/ui/cloud-background';
import { MatriculaNotificationBell } from '@/components/notifications/MatriculaNotificationBell';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { useAuth } from '@/contexts/AuthContext';
import logoImg from '@/assets/logo.png';
import logoDarkImg from '@/assets/logo-dark.png';

interface MatricloudLayoutProps {
  children: ReactNode;
}

export function MatricloudLayout({ children }: MatricloudLayoutProps) {
  const { hasModulo, loading } = useEscolaModulos();
  const { isAdmin, isFranqueado, isConsultor } = useAuth();

  const canAccessMatricloud = isAdmin || isFranqueado || isConsultor || hasModulo('matricloud');

  if (!loading && !canAccessMatricloud) {
    return <Navigate to="/" replace />;
  }

  return (
    <SidebarProvider>
      <CloudBackground />
      <div className="flex h-screen w-full overflow-hidden relative z-[1]">
        <MatricloudSidebar />
        <main className="flex-1 overflow-y-auto flex flex-col" style={{ WebkitOverflowScrolling: 'touch' }}>
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-border/50 bg-background/70 px-4 backdrop-blur-sm dark:border-white/[0.06] dark:bg-background/60 relative">
            <div className="flex items-center gap-1">
              <SidebarTrigger className="-ml-1" />
            </div>
            <div className="absolute left-1/2 -translate-x-1/2 md:hidden">
              <img src={logoImg} alt="Fivecloud" className="h-5 w-auto object-contain dark:hidden" />
              <img src={logoDarkImg} alt="Fivecloud" className="hidden h-5 w-auto object-contain dark:block" />
            </div>
            <div className="flex items-center gap-1">
              <MatriculaNotificationBell />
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
