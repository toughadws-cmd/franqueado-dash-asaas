import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function usePushSubscription() {
  const { user } = useAuth();

  const subscribe = useCallback(async () => {
    if (!user) {
      console.log("[Push] No user, skipping");
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      console.log("[Push] Browser does not support push");
      return;
    }

    // Don't run in iframe/preview
    try {
      if (window.self !== window.top) return;
    } catch {
      return;
    }
    if (
      window.location.hostname.includes("id-preview--") ||
      window.location.hostname.includes("lovableproject.com")
    ) {
      console.log("[Push] Skipping in preview environment");
      return;
    }

    console.log("[Push] Requesting notification permission...");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      console.log("[Push] Permission denied:", permission);
      return;
    }
    console.log("[Push] Permission granted");

    try {
      const registration = await navigator.serviceWorker.ready;
      console.log("[Push] Service worker ready");

      // Fetch VAPID public key via supabase.functions.invoke
      console.log("[Push] Fetching VAPID key...");
      const { data, error: fnError } = await supabase.functions.invoke(
        "send-push-notification",
        { method: "GET" }
      );

      if (fnError) {
        console.error("[Push] Error fetching VAPID key:", fnError);
        return;
      }

      const publicKey = data?.publicKey;
      if (!publicKey) {
        console.error("[Push] VAPID public key not available in response:", data);
        return;
      }
      console.log("[Push] Got VAPID key");

      const applicationServerKey = urlBase64ToUint8Array(publicKey).buffer as ArrayBuffer;

      // Check existing subscription
      let subscription = await registration.pushManager.getSubscription();
      const isNewSubscription = !subscription;
      if (!subscription) {
        console.log("[Push] Creating new subscription...");
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
        console.log("[Push] Subscription created");
      } else {
        console.log("[Push] Using existing subscription");
      }

      const subJson = subscription.toJSON();
      const endpoint = subJson.endpoint!;
      const p256dh = subJson.keys!.p256dh!;
      const auth = subJson.keys!.auth!;

      console.log("[Push] Upserting to database...");
      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: user.id,
          endpoint,
          p256dh,
          auth,
        },
        { onConflict: "endpoint" }
      );

      if (error) {
        console.error("[Push] Error saving subscription:", error);
      } else {
        console.log("[Push] Subscription saved successfully!");

        // Send welcome notification on first activation
        if (isNewSubscription && !localStorage.getItem("push_welcome_sent")) {
          try {
            const { data: config } = await supabase
              .from("notificacao_config" as any)
              .select("*")
              .eq("chave", "boas_vindas")
              .eq("ativo", true)
              .single();

            if (config) {
              // Fetch user name
              const { data: profile } = await supabase
                .from("profiles")
                .select("nome")
                .eq("user_id", user.id)
                .single();

              const nome = profile?.nome || "usuário";
              const titulo = ((config as any).titulo as string).replace(/{nome}/g, nome);
              const mensagem = ((config as any).mensagem as string).replace(/{nome}/g, nome);

              console.log("[Push] Sending welcome notification...");
              await supabase.functions.invoke("send-push-notification", {
                body: { titulo, mensagem, user_id: user.id },
              });
              localStorage.setItem("push_welcome_sent", "1");
              console.log("[Push] Welcome notification sent!");
            }
          } catch (err) {
            console.warn("[Push] Welcome notification failed (non-critical):", err);
          }
        }
      }
    } catch (err) {
      console.error("[Push] Registration error:", err);
    }
  }, [user]);

  return { subscribe };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from(rawData, (char) => char.charCodeAt(0));
}
