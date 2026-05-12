const CACHE = 'sensei-v1';

// Everything needed for offline vocab study
const STATIC_ASSETS = [
  './dashboard.html',
  './vocab.html',
  './index.html',
  './manifest.json',
  './icon.svg',
];

// ── Install: pre-cache all static assets ─────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(STATIC_ASSETS))
  );
  // Activate immediately without waiting for old tabs to close
  self.skipWaiting();
});

// ── Activate: remove stale caches ────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE).map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: route requests ─────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;

  // Anthropic API calls: network-only (graceful offline failure)
  if (request.url.includes('api.anthropic.com')) {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(
          JSON.stringify({ error: 'You are offline. Chat is unavailable, but vocabulary study works!' }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );
    return;
  }

  // Everything else: cache-first, then network, then cache on miss
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        // Only cache successful same-origin responses
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        const toCache = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, toCache));
        return response;
      });
    })
  );
});
