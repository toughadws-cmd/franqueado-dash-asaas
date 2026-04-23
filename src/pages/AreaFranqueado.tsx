import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { CloudBackground } from "@/components/ui/cloud-background";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, LogOut, ShieldCheck, Star, Stethoscope, ShoppingCart, Banknote } from "lucide-react";
import HighlightCard from "@/components/ui/highlight-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ThemeToggle";
import logoImg from "@/assets/logo.png";
import logoDarkImg from "@/assets/logo-dark.png";

interface AreaCard {
  title: string;
  description: string;
  icon: React.ElementType;
  url?: string;
  comingSoon?: boolean;
}

const cards: AreaCard[] = [
  { title: "Conta Asaas", description: "Configurar recebimento de boletos e PIX", icon: Banknote, url: "/asaas/conta" },
  { title: "Acessos de Colaboradores", description: "Permissões individuais da equipe", icon: ShieldCheck, url: "/consultores/acessos" },
  { title: "Programa de Pontos", description: "Pontos e recompensas", icon: Star, url: "/programa-pontos" },
  { title: "Diagnóstico Five", description: "Saúde geral da sua unidade", icon: Stethoscope, url: "/diagnostico" },
  { title: "Loja", description: "Compre brindes e materiais", icon: ShoppingCart, comingSoon: true },
];

export default function AreaFranqueado() {
  const { user, profile, signOut, loading, dataLoaded, isAdmin, isFranqueado } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth", { replace: true });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!loading && dataLoaded && user && !isAdmin && !isFranqueado) {
      navigate("/", { replace: true });
    }
  }, [loading, dataLoaded, user, isAdmin, isFranqueado, navigate]);

  if (loading || !dataLoaded) return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth", { replace: true });
  };

  const getInitials = (name: string) =>
    name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <div className="min-h-screen bg-background relative">
      <CloudBackground />
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border/50 bg-background/70 px-6 backdrop-blur-2xl dark:border-white/[0.06] dark:bg-background/60 relative">
        <div className="flex items-center gap-3">
          <img src={logoImg} alt="Fivecloud" className="h-6 w-auto object-contain dark:hidden" loading="eager" fetchPriority="high" />
          <img src={logoDarkImg} alt="Fivecloud" className="hidden h-6 w-auto object-contain dark:block" loading="eager" fetchPriority="high" />
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <button
            onClick={() => navigate("/configuracoes")}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted transition-colors"
          >
            <Avatar className="h-8 w-8">
              <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.nome || "Usuário"} />
              <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                {profile?.nome ? getInitials(profile.nome) : "U"}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-medium text-foreground hidden sm:inline">{profile?.nome}</span>
          </button>
          <Button variant="ghost" size="icon" onClick={handleSignOut} className="h-8 w-8 text-muted-foreground">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10 relative z-[1]">
        <div className="mb-6">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => navigate("/")}>
            <ArrowLeft className="h-4 w-4" />
            Painel Inicial
          </Button>
        </div>

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Área do Franqueado</h1>
          <p className="text-sm text-muted-foreground mt-1">Ferramentas de gestão e benefícios exclusivos</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <HighlightCard
              key={card.title}
              title={card.title}
              description={card.description}
              icon={<card.icon className="h-6 w-6" />}
              onClick={card.comingSoon || !card.url ? undefined : () => navigate(card.url!)}
              className={card.comingSoon ? "opacity-60 cursor-not-allowed" : ""}
              extra={card.comingSoon ? <Badge variant="secondary">Em breve</Badge> : undefined}
            />
          ))}
        </div>
      </main>
    </div>
  );
}
