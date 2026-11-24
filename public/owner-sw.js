/* OVE admin service worker: only shows Web Push alerts for the owner (new requests, absences, daily summary)
   and opens the matching admin page when one is tapped. No caching, so admin updates are never held back. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (_) {
    d = { body: e.data ? e.data.text() : "" };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "OVE", {
      body: d.body || "",
      icon: "/icon-192.png",
      tag: d.tag || undefined,
      lang: "ar",
      dir: "rtl",
      data: { url: d.url && d.url !== "/notifications" ? d.url : "/dashboard" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/dashboard", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && "navigate" in c) return c.navigate(url).then((w) => w && w.focus());
      }
      return self.clients.openWindow(url);
    }),
  );
});
