import { ArrowLeft, LogIn } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ThemeToggle';
import logoImg from '@/assets/logo.png';
import logoDarkImg from '@/assets/logo-dark.png';

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/70 backdrop-blur-2xl dark:border-white/[0.06] dark:bg-background/60">
      <div className="container mx-auto flex h-14 items-center justify-between px-4">
        <Link to="/" className="hidden sm:flex items-center gap-2">
          <img src={logoImg} alt="Fivecloud" className="h-8 w-auto dark:hidden" loading="eager" fetchPriority="high" />
          <img src={logoDarkImg} alt="Fivecloud" className="hidden h-8 w-auto dark:block" loading="eager" fetchPriority="high" />
        </Link>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard" className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Voltar ao menu</span>
            </Link>
          </Button>
          <ThemeToggle />
          <Button asChild variant="outline" size="sm">
            <Link to="/auth" className="flex items-center gap-2">
              <LogIn className="h-4 w-4" />
              <span className="hidden sm:inline">Entrar</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}