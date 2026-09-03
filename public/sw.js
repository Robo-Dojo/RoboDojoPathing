const VERSION = "v3";
const CACHE_NAME = `pedro-visualizer-${VERSION}`;

// On install, cache the app shell so it's available offline
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.add("/")),
  );
  // Activate immediately without waiting for old SW clients to close
  self.skipWaiting();
});

// Delete old caches on activate
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.map((name) => {
          if (name !== CACHE_NAME) return caches.delete(name);
        }),
      );
      await clients.claim();
    })(),
  );
});

// Network-first: always try the network so users get the latest version.
// Only fall back to cache when offline.
self.addEventListener("fetch", (event) => {
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const networkResponse = await fetch(event.request);
        if (networkResponse.ok) {
          cache.put(event.request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        const cachedResponse = await cache.match(event.request);
        if (cachedResponse) return cachedResponse;
        return new Response(null, { status: 404 });
      }
    })(),
  );
});
