import { useState, useEffect } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { usePushSubscription } from "@/hooks/usePushSubscription";
import { useAuth } from "@/contexts/AuthContext";

const PROMPT_STORAGE_KEY = "push-prompt-dismissed";

export function PushPermissionPrompt() {
  const [show, setShow] = useState(false);
  const { subscribe } = usePushSubscription();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    if (!("PushManager" in window)) return;
    if (Notification.permission === "granted") {
      // Already granted — silently subscribe
      subscribe();
      return;
    }
    if (Notification.permission === "denied") return;
    if (localStorage.getItem(PROMPT_STORAGE_KEY)) return;

    // Don't show in iframe/preview
    try {
      if (window.self !== window.top) return;
    } catch {
      return;
    }

    const timer = setTimeout(() => setShow(true), 3000);
    return () => clearTimeout(timer);
  }, [user, subscribe]);

  const handleAllow = async () => {
    setShow(false);
    localStorage.setItem(PROMPT_STORAGE_KEY, "accepted");
    await subscribe();
  };

  const handleDismiss = () => {
    setShow(false);
    localStorage.setItem(PROMPT_STORAGE_KEY, "dismissed");
  };

  if (!show) return null;

  return (
    <Dialog open={show} onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent className="max-w-sm rounded-2xl border-border/30 bg-background/80 backdrop-blur-2xl">
        <DialogHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Bell className="h-7 w-7 text-primary" />
          </div>
          <DialogTitle className="text-lg font-bold text-foreground">
            Ativar Notificações
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Receba alertas em tempo real quando uma nova matrícula for lançada, mesmo com o app fechado.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={handleDismiss}>
            Agora não
          </Button>
          <Button className="flex-1 gap-2" onClick={handleAllow}>
            <Bell className="h-4 w-4" />
            Ativar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
