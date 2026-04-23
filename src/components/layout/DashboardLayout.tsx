import { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { CloudBackground } from '@/components/ui/cloud-background';
import { MatriculaNotificationBell } from '@/components/notifications/MatriculaNotificationBell';
import { PontosCelebrationPopup } from '@/components/pontos/PontosCelebrationPopup';

interface DashboardLayoutProps {
  children: ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const showBack = location.pathname !== '/dashboard';

  return (
    <SidebarProvider>
      <CloudBackground />
      <div className="flex h-screen w-full overflow-hidden relative z-[1]">
        <AppSidebar />
        <main className="flex-1 overflow-y-auto flex flex-col" style={{ WebkitOverflowScrolling: 'touch' }}>
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-border/50 bg-background/70 px-4 backdrop-blur-sm dark:border-white/[0.06] dark:bg-background/60">
            <div className="flex items-center gap-1">
              <SidebarTrigger className="-ml-1" />
              {showBack && (
                <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')} className="h-8 w-8">
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              )}
            </div>
            <div className="flex items-center gap-1">
              <MatriculaNotificationBell />
              <ThemeToggle />
            </div>
          </header>
          <div className="flex-1 overflow-auto p-4 sm:p-6">
            {children}
          </div>
          <PontosCelebrationPopup />
        </main>
      </div>
    </SidebarProvider>
  );
}
