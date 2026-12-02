// Safe MedLens AI Service Worker: caches only public branding & manifest assets, never /api/, Auth, or Firestore data.
const CACHE_NAME = 'medlens-public-v4';
const PUBLIC_ASSETS = [
  '/manifest.webmanifest?v=4',
  '/branding/medlens-icon.png?v=4',
  '/branding/medlens-icon-192.png?v=4',
  '/branding/medlens-icon-512.png?v=4',
  '/branding/medlens-icon-maskable-192.png?v=4',
  '/branding/medlens-icon-maskable-512.png?v=4',
  '/branding/apple-touch-icon.png?v=4',
  '/branding/favicon.ico?v=4',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PUBLIC_ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/__')) return;

  // Network-first for manifest so installed PWAs always discover icon/splash updates
  if (url.pathname === '/manifest.webmanifest') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Cache-first for versioned /branding/ icons
  if (url.pathname.startsWith('/branding/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => undefined);
          }
          return res;
        });
      })
    );
  }
});
