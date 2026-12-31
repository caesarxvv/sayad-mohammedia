const CACHE = 'sayad-mohammedia-v41';
const CORE = ['/', '/index.html', '/manifest.webmanifest', '/logo.png', '/favicon.ico', '/favicon-32x32.png', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  // Never intercept or cache the service worker script itself.
  if (url.pathname === '/sw.js') return;
  // Pre-baked 10 km seabed cells are cached in IndexedDB by the app, not in the service worker.
  if (url.pathname.startsWith('/cells/')) return;
  // Live weather, map tiles, and third-party APIs bypass SW cache to avoid opaque storage quota bloat.
  if (
    url.origin !== self.location.origin ||
    url.hostname.includes('open-meteo.com') ||
    url.hostname.includes('google.com') ||
    url.hostname.includes('openwaters.io') ||
    url.hostname.includes('openseamap.org') ||
    url.hostname.includes('gebco.net') ||
    url.hostname.includes('emodnet-bathymetry.eu') ||
    url.hostname.includes('supabase.co')
  ) return;

  // Always prefer fresh HTML from the network on navigation so new builds load immediately.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(async () => (await caches.match('/index.html')) || Response.error())
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(event.request);
        if (hit) return hit;
        return Response.error();
      })
  );
});
