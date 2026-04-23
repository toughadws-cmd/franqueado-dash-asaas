import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { CloudBackground } from '@/components/ui/cloud-background';
import { ThemeToggle } from '@/components/ThemeToggle';
import { MatriculaNotificationBell } from '@/components/notifications/MatriculaNotificationBell';

interface BlogLayoutProps {
  children: ReactNode;
}

export function BlogLayout({ children }: BlogLayoutProps) {
  const navigate = useNavigate();

  return (
    <>
      <CloudBackground />
      <div className="flex flex-col min-h-screen w-full relative z-[1]">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-4 border-b border-border/50 bg-background/70 px-4 backdrop-blur-sm dark:border-white/[0.06] dark:bg-background/60">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Painel
          </Button>
          <div className="flex items-center gap-1">
            <MatriculaNotificationBell />
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 overflow-auto p-4 sm:p-6">
          {children}
        </main>
      </div>
    </>
  );
}
