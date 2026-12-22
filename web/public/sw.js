/*
 * Shows a friendly page when someone opens or reloads Pilott without a connection. That is all it
 * does: pages hold private member details, so none of them are ever stored on the device.
 */
const CACHE = "pilott-offline-2";
const OFFLINE_PAGE = "/offline.html";
const FILES = [OFFLINE_PAGE, "/brand/pilott-mark.webp"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("pilott-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => (await caches.match(OFFLINE_PAGE)) ?? Response.error()));
    return;
  }
  const url = new URL(request.url);
  if (url.origin === self.location.origin && url.pathname === "/brand/pilott-mark.webp") {
    event.respondWith(fetch(request).catch(async () => (await caches.match(request)) ?? Response.error()));
  }
});
