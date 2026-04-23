import { ReactNode, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AdministrativoSidebar } from './AdministrativoSidebar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { CloudBackground } from '@/components/ui/cloud-background';
import { MatriculaNotificationBell } from '@/components/notifications/MatriculaNotificationBell';
import { ShieldAlert } from 'lucide-react';

interface AdministrativoLayoutProps {
  children: ReactNode;
}

export function AdministrativoLayout({ children }: AdministrativoLayoutProps) {
  const { hasModulo, loading } = useEscolaModulos();
  const { escolaIds, isAdmin, isProfessor, isConsultor, isCoordenadorPedagogico, isFranqueado, isAdm } = useAuth();
  const [bloqueada, setBloqueada] = useState(false);
  const [checkingBlock, setCheckingBlock] = useState(true);

  useEffect(() => {
    if (isAdmin || escolaIds.length === 0) {
      setCheckingBlock(false);
      return;
    }
    supabase
      .from('escolas')
      .select('bloqueada')
      .in('id', escolaIds)
      .then(({ data }) => {
        if (data?.some((e: any) => e.bloqueada)) setBloqueada(true);
        setCheckingBlock(false);
      });
  }, [escolaIds, isAdmin]);

  const isBlockedRole = (isProfessor || isConsultor || isCoordenadorPedagogico) && !isAdmin && !isFranqueado && !isAdm && !hasModulo('administrativo');

  if (!loading && (isBlockedRole || !hasModulo('administrativo'))) {
    return <Navigate to="/" replace />;
  }

  if (!checkingBlock && bloqueada) {
    return (
      <div className="flex h-screen items-center justify-center bg-background p-4">
        <div className="text-center space-y-4 max-w-md">
          <ShieldAlert className="mx-auto h-16 w-16 text-destructive" />
          <h1 className="text-2xl font-bold text-foreground">Acesso Bloqueado</h1>
          <p className="text-muted-foreground">O acesso ao sistema está temporariamente bloqueado. Entre em contato com a franqueadora para mais informações.</p>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <CloudBackground />
      <div className="flex h-screen w-full overflow-hidden relative z-[1]">
        <AdministrativoSidebar />
        <main className="flex-1 overflow-y-auto flex flex-col" style={{ WebkitOverflowScrolling: 'touch' }}>
          <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-border/50 bg-background/70 px-4 backdrop-blur-sm dark:border-white/[0.06] dark:bg-background/60">
            <div className="flex items-center gap-1">
              <SidebarTrigger className="-ml-1" />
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
