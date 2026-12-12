/* Mon foyer — service worker : réseau d’abord (toujours la dernière version), cache en secours hors ligne. */
const CACHE = 'mon-foyer-v2';
const SHELL = ['./', './index.html', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  // 'reload' : ne jamais reprendre une ancienne copie gardée par le navigateur
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const nom of await caches.keys()) {
      if (nom.startsWith('mon-foyer-') && nom !== CACHE) await caches.delete(nom);
      else if (nom.startsWith('grand-livre-')) {
        // Retire seulement les copies de Grand Livre enregistrées sous l’adresse de Mon foyer
        const c = await caches.open(nom);
        for (const r of await c.keys()) if (r.url.startsWith(self.registration.scope)) await c.delete(r);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) { const copie = res.clone(); caches.open(CACHE).then((c) => c.put(req, copie)); }
        return res;
      })
      .catch(() => caches.open(CACHE).then((c) => c.match(req)
        .then((hit) => hit || (req.mode === 'navigate' ? c.match('./index.html') : Response.error()))))
  );
});
