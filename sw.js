const CACHE_NAME = 'dbz-pinball-v3';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './three.min.js',
  './physics.js',
  './audio.js',
  './precomputed-stats.js',
  './dbz-assets.js',
  './fist-asset.js',
  './scene3d.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Heavy immutable assets (Three.js, embedded artwork, icons): Cache-First for instant mobile launch!
  const isHeavyStatic = /\/(three\.min\.js|dbz-assets\.js|fist-asset\.js|icons\/)/.test(url.pathname);
  if (isHeavyStatic) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return resp;
        });
      })
    );
    return;
  }

  // App shell & scripts: Network-First so new updates roll out immediately, with seamless offline cache fallback!
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        }
        return resp;
      })
      .catch(() => caches.match(event.request).then((m) => m || caches.match('./index.html')))
  );
});
