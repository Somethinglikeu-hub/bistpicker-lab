// This old copy is retired: every address of it opens the app, also without a connection.
const APP = new URL('/MobileInv-feed/', self.location.origin).href;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => event.waitUntil((async () => {
  // Caches belong to the whole site, so only those of this copy may go.
  for (const key of await caches.keys()) {
    if (key.startsWith('bist-lab-')) await caches.delete(key);
  }
  await self.clients.claim();
  for (const page of await self.clients.matchAll({ type: 'window' })) page.navigate(APP).catch(() => {});
})()));

self.addEventListener('fetch', event => {
  if (event.request.mode === 'navigate') event.respondWith(Response.redirect(APP, 302));
});
