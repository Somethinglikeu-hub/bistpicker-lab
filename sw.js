const CACHE_NAME = 'bist-lab-main-shell-v26';
const APP_SHELL = [
  './',
  './index.html',
  './v2.html',
  './v2-app.js',
  './index.css?v=26',
  './app.js?v=26',
  './portfolio-costs.js?v=26',
  './manifest.webmanifest?v=26',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './vendor/pako.min.js?v=26',
  './vendor/sql-wasm.js?v=26',
  './vendor/sql-wasm.wasm?v=26',
  './vendor/apexcharts.min.js?v=26'
];

self.addEventListener('install', (e) => {
  console.log('[Service Worker] Install event');
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      console.log('[Service Worker] Caching app shell assets');
      await cache.addAll(
        APP_SHELL.map(asset => new Request(asset, { cache: 'reload' }))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  console.log('[Service Worker] Activate event');
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key.startsWith('bist-lab-main-shell-') && key !== CACHE_NAME) {
            console.log('[Service Worker] Removing old cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);
  if (!url.href.startsWith(self.registration.scope) || url.href.startsWith(self.registration.scope + 'v2/')) return;

  // Snapshot metadata and database content must always be checked online.
  // The application itself falls back to the last IndexedDB snapshot offline.
  if (url.pathname.includes('mobile_snapshot.db.gz') || url.pathname.endsWith('.json')) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }));
    return;
  }

  // Navigation must only refresh its own document.
  if (e.request.mode === 'navigate') {
    const page = url.pathname.endsWith('/v2.html') ? './v2.html' : './index.html';
    e.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME).catch(() => null);
      try {
        const response = await fetch(e.request);
        if (response.ok && cache && !response.redirected &&
            [self.registration.scope, new URL(page, self.registration.scope).href].includes(url.origin + url.pathname)) {
          await cache.put(page, response.clone()).catch(() => {});
        }
        return response;
      } catch (error) {
        const fallback = await cache?.match(page);
        if (fallback) return fallback;
        throw error;
      }
    })());
    return;
  }

  const key = url.origin + url.pathname;
  const asset = APP_SHELL.find(path => new URL(path, self.registration.scope).pathname === url.pathname);
  if (!asset) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    try {
      const response = await fetch(e.request);
      if (cache && response.ok && !response.redirected && url.href === new URL(asset, self.registration.scope).href) {
        await cache.put(asset, response.clone()).catch(() => {});
      }
      return response;
    } catch (error) {
      const cached = await cache?.match(key, { ignoreSearch: true });
      if (cached) return cached;
      throw error;
    }
  })());
});
