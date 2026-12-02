// StealthRelay PWA Service Worker — Zero-Knowledge Network-First Shell
// Never caches /api/*, encrypted shards, or authentication endpoints.
const CACHE_NAME = 'stealthrelay-pwa-shell-v1';
const SAFE_ASSETS = ['/manifest.json', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SAFE_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache dynamic API/auth/admin routes
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/stealthadmin') ||
    url.pathname.startsWith('/_next/webpack')
  ) {
    return;
  }

  // Serve safe static PWA assets cache-first with background refresh
  if (SAFE_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req))
    );
  }
});
