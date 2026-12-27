const CACHE = 'sayad-mohammedia-v27';
const CORE = ['/', '/index.html', '/manifest.webmanifest', '/logo.png', '/icon.svg', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});
// The page asks a waiting worker to take over when the user taps Reload.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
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
  event.respondWith(
    fetch(event.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
      }
      return res;
    }).catch(async () => {
      const hit = await caches.match(event.request);
      if (hit) return hit;
      // Only page navigations fall back to index.html. Asset requests must not,
      // or the browser gets HTML where it expects JavaScript or CSS.
      if (event.request.mode === 'navigate') return caches.match('/index.html');
      return Response.error();
    })
  );
});
