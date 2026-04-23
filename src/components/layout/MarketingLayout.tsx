import { ReactNode, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { MarketingSidebar } from './MarketingSidebar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useEscolaModulos } from '@/hooks/useEscolaModulos';
import { useAuth } from '@/contexts/AuthContext';
import { CloudBackground } from '@/components/ui/cloud-background';
import { MatriculaNotificationBell } from '@/components/notifications/MatriculaNotificationBell';

interface MarketingLayoutProps {
  children: ReactNode;
}

export function MarketingLayout({ children }: MarketingLayoutProps) {
  const { hasModulo, loading } = useEscolaModulos();
  const { isAdmin } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!isAdmin && !hasModulo('marketing')) {
    return <Navigate to="/" replace />;
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background relative">
        <CloudBackground />
        <MarketingSidebar />
        <main className="flex-1 relative z-[1]">
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b border-border/50 bg-background/70 px-6 backdrop-blur-sm">
            <SidebarTrigger />
            <div className="flex-1" />
            <div className="flex items-center gap-1">
              <MatriculaNotificationBell />
              <ThemeToggle />
            </div>
          </header>
          <div className="p-6">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  );
}
