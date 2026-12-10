/* Service worker del Dashboard POY (PWA). Súbelo junto a index.html, en la misma carpeta. */
const CACHE = 'poy-pwa-v1';
const CHART = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // Cada recurso por separado: si uno falla, la instalación no se cae.
    await Promise.all(['./', './index.html', CHART].map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const mismoOrigen = url.origin === self.location.origin;
  if (!mismoOrigen && url.href !== CHART) return;

  // Página: primero la red (así un index.html nuevo se ve al instante), y sin conexión usa la copia guardada.
  if (req.mode === 'navigate' || (mismoOrigen && /\/(index\.html)?$/.test(url.pathname))) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await fetch(req, { cache: 'no-cache' });
        if (r && r.ok) c.put(req.mode === 'navigate' ? './index.html' : req, r.clone()).catch(() => {});
        return r;
      } catch (_) {
        return (await c.match(req, { ignoreSearch: true })) || (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Resto (Chart.js, sw.js, etc.): primero la copia guardada y se actualiza en segundo plano.
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    const red = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()).catch(() => {}); return r; }).catch(() => null);
    return hit || (await red) || Response.error();
  })());
});
