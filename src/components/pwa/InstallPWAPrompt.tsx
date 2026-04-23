import { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Share, Plus, X } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const STORAGE_KEY = "pwa-install-dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPWAPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const isMobile = useIsMobile();
  const { user } = useAuth();

  const isStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as any).standalone === true);

  useEffect(() => {
    // If already in standalone mode, record the install
    if (isStandalone && user) {
      const platform = /iPad|iPhone|iPod/.test(navigator.userAgent) ? "ios" : "android";
      supabase.from("pwa_installs" as any).upsert(
        { user_id: user.id, platform },
        { onConflict: "user_id,platform" }
      ).then(() => {});
    }
  }, [isStandalone, user]);

  useEffect(() => {
    if (isStandalone) return;
    if (!isMobile) return;
    if (!user) return;
    if (localStorage.getItem(STORAGE_KEY) === "installed") return;

    const ua = navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    setIsIOS(ios);

    if (ios) {
      setShowPrompt(true);
      return;
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, [isStandalone, isMobile, user]);

  const savePwaInstall = useCallback(async (platform: string) => {
    if (!user) return;
    try {
      await supabase.from("pwa_installs" as any).upsert(
        { user_id: user.id, platform },
        { onConflict: "user_id,platform" }
      );
    } catch {}
  }, [user]);

  const handleInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      localStorage.setItem(STORAGE_KEY, "installed");
      await savePwaInstall("android");
    }
    setDeferredPrompt(null);
    setShowPrompt(false);
  }, [deferredPrompt, savePwaInstall]);

  const handleDismiss = useCallback(() => {
    setShowPrompt(false);
  }, []);

  if (!showPrompt || !isMobile) return null;

  return (
    <Dialog open={showPrompt} onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent className="max-w-sm rounded-2xl border-border/30 bg-background/80 backdrop-blur-2xl">
        <DialogHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Download className="h-7 w-7 text-primary" />
          </div>
          <DialogTitle className="text-lg font-bold text-foreground">
            Instalar Fivecloud
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Adicione o app à tela inicial do seu celular para acesso rápido, como um aplicativo nativo.
          </DialogDescription>
        </DialogHeader>

        {isIOS ? (
          <div className="space-y-3 rounded-xl bg-muted/50 p-4 text-sm text-foreground">
            <p className="font-medium">Como instalar no iPhone:</p>
            <ol className="space-y-2 pl-1">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  1
                </span>
                <span>
                  Toque no ícone <Share className="inline h-4 w-4 align-text-bottom text-primary" /> <strong>Compartilhar</strong>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  2
                </span>
                <span>
                  Selecione <Plus className="inline h-4 w-4 align-text-bottom text-primary" /> <strong>Adicionar à Tela Inicial</strong>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  3
                </span>
                <span>Toque em <strong>Adicionar</strong></span>
              </li>
            </ol>
          </div>
        ) : null}

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={handleDismiss}>
            Agora não
          </Button>
          {!isIOS && (
            <Button className="flex-1 gap-2" onClick={handleInstall}>
              <Download className="h-4 w-4" />
              Instalar
            </Button>
          )}
          {isIOS && (
            <Button className="flex-1" onClick={handleDismiss}>
              Entendi
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
