/// <reference lib="webworker" />
import { precacheAndRoute } from "workbox-precaching";
import { clientsClaim } from "workbox-core";

declare const self: ServiceWorkerGlobalScope;

// Workbox precaching
precacheAndRoute(self.__WB_MANIFEST);
clientsClaim();
self.skipWaiting();

// Push notification handler
self.addEventListener("push", (event) => {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const { title, body, icon, badge, url } = data;

    event.waitUntil(
      self.registration.showNotification(title || "Fivecloud", {
        body: body || "Nova notificação",
        icon: icon || "/pwa-192x192.png",
        badge: badge || "/pwa-192x192.png",
        data: { url: url || "/" },
        tag: "fivecloud-notification",
        renotify: true,
      } as NotificationOptions)
    );
  } catch {
    // Fallback for plain text
    event.waitUntil(
      self.registration.showNotification("Fivecloud", {
        body: event.data.text(),
        icon: "/pwa-192x192.png",
      })
    );
  }
});

// Notification click handler
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = event.notification.data?.url || "/";
  const isExternal = url.startsWith("http://") || url.startsWith("https://");

  event.waitUntil(
    isExternal
      ? self.clients.openWindow(url)
      : self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
          for (const client of clients) {
            if (client.url.includes(self.location.origin) && "focus" in client) {
              client.navigate(url);
              return client.focus();
            }
          }
          return self.clients.openWindow(url);
        })
  );
});
