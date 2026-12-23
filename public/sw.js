// Only public assets go in Cache Storage. Never cache a signed-in page or an API response.
const CACHE = "dreamhome-shell-v1";
const shell = [
  "/offline.html",
  "/offline.js",
  "/offline.css",
  "/dream-192.png",
  "/dream-512.png",
  "/dream-mask.png",
  "/manifest.webmanifest",
  "/ml.woff2",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(shell))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith("dreamhome-shell-") && name !== CACHE)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (shell.includes(url.pathname) && !url.search) {
    event.respondWith(
      caches
        .open(CACHE)
        .then(
          async (cache) => (await cache.match(url.pathname)) ?? fetch(request),
        ),
    );
  } else if (request.mode === "navigate" && !url.pathname.startsWith("/api/")) {
    // Navigation must not reuse authenticated HTML from the HTTP cache.
    const offline = async () =>
      (await (await caches.open(CACHE)).match("/offline.html")) ??
      Response.error();
    event.respondWith(
      self.navigator.onLine === false
        ? offline()
        : fetch(request, { cache: "no-store" }).catch(offline),
    );
  }
});
self.addEventListener("push", (event) => {
  let ml = false;
  try {
    ml = event.data?.json().language === "ml";
  } catch {}
  event.waitUntil(
    self.registration.showNotification("DreamHome ERP", {
      body: ml
        ? "പുതിയ അറിയിപ്പുകൾ കാണാൻ ആപ്പ് തുറക്കുക."
        : "Open the app to review your notifications.",
      tag: "dreamhome-daily",
      icon: "/dream-192.png",
      badge: "/dream-192.png",
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const href = new URL("/notifications", self.location.origin).href;
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const open = windows.find((c) => c.url === href);
      return open ? open.focus() : self.clients.openWindow(href);
    })(),
  );
});
