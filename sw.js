// Service worker : notifications groupées (messages) et appels entrants, même application fermée
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const setBadge = (n) => {
  try {
    if (self.navigator.setAppBadge) return n > 0 ? self.navigator.setAppBadge(n) : self.navigator.clearAppBadge();
  } catch (e) {}
};

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (cl.some((c) => c.visibilityState === "visible")) return; // application ouverte : elle prévient elle-même

    if (d.kind === "call") {
      return self.registration.showNotification("📞 Appel entrant", {
        body: "Touchez pour répondre", tag: "tk-call", renotify: true, requireInteraction: true,
        icon: "icon-192.png", badge: "badge-72.png", vibrate: [400, 200, 400, 200, 400, 200, 400],
      });
    }
    const ex = await self.registration.getNotifications({ tag: "tk-msg" });
    const n = ex.length ? ((ex[0].data && ex[0].data.n) || 1) + 1 : 1;
    setBadge(n);
    return self.registration.showNotification("Translet Kinois", {
      body: "💬 " + (n > 1 ? n + " nouveaux messages" : "Nouveau message"),
      tag: "tk-msg", renotify: true, data: { n },
      icon: "icon-192.png", badge: "badge-72.png", vibrate: [200, 100, 200],
    });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  setBadge(0);
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (l.length) { await l[0].focus(); l[0].postMessage({ type: "check-calls" }); }
    else await self.clients.openWindow("./");
  })());
});
