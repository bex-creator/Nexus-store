/* Nexus Store service worker.
 * Network-first for pages and static assets, with Cache Storage fallback when offline.
 * API calls, POSTs and shared-preview pages are never cached.
 */
const CACHE_NAME = 'nexus-store-offline-v5-next';

const STATIC_HOSTS = new Set([
  'cdn.tailwindcss.com', 'unpkg.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net',
  'fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com',
  'images.unsplash.com', 'api.dicebear.com'
]);

self.addEventListener('install', (event) => { event.waitUntil(self.skipWaiting()); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('nexus-store-') && n !== CACHE_NAME).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch (_) { return; }

  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/p/'))) return;

  const isNavigation = sameOrigin && request.mode === 'navigate';
  const kinds = ['script', 'style', 'font', 'image'];
  const isSameOriginStatic = sameOrigin && (kinds.includes(request.destination) || url.pathname.endsWith('.webmanifest'));
  const isCdnStatic = STATIC_HOSTS.has(url.hostname) && kinds.includes(request.destination);
  if (!isNavigation && !isSameOriginStatic && !isCdnStatic) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response && (response.ok || response.type === 'opaque')) {
        try { await cache.put(request, response.clone()); } catch (_) { /* storage full */ }
      }
      return response;
    } catch (_) {
      const cached = await cache.match(request, { ignoreSearch: isNavigation });
      if (cached) return cached;
      if (isNavigation) {
        const root = await cache.match(new URL('/', self.location.origin).href, { ignoreSearch: true });
        if (root) return root;
      }
      return new Response('Nexus Store is offline and this resource has not been cached yet.', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});
