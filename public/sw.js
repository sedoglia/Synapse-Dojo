// Network-first service worker: always fresh online, still playable offline.
// Only this site's own files are cached; requests to other origins (e.g. analytics) pass through untouched.
// Leaderboard API calls (api/…) are never cached: they must always be live.
// v2: drops copies of the home page that older versions could store under the name of a missing file.
const CACHE = 'synapse-dojo-v2';
const API = new URL('api/', self.registration.scope).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin || e.request.url.startsWith(API)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(e.request);
        // Only real files are cached: never an error page, nor HTML returned for a script or style.
        const html = (res.headers.get('content-type') ?? '').includes('text/html');
        if (res.ok && !(html && ['script', 'style'].includes(e.request.destination))) cache.put(e.request, res.clone());
        return res;
      } catch {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        // A page opened with parameters (a notification, a shared link) is the one kept without them.
        const page = e.request.mode === 'navigate' && (await cache.match(e.request, { ignoreSearch: true }));
        if (page) return page;
        throw new Error('offline and not cached');
      }
    })(),
  );
});

// Optional reminders of the Synapse Sudoku Dojo (server/push.ts): at most one a day, only if the person turned them on.
self.addEventListener('push', (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === 'string' ? data.title : 'Synapse Dojo';
  e.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === 'string' ? data.body : '',
      icon: new URL('icon-192.png', self.registration.scope).href,
      badge: new URL('badge-96.png', self.registration.scope).href,
      tag: `sudoku-${data.kind ?? 'daily'}`,
      data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/?sudoku' },
    }),
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url ?? '/?sudoku&from=push', self.registration.scope).href;
  e.waitUntil(
    (async () => {
      const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const same = open.find((c) => new URL(c.url).origin === self.location.origin);
      if (same) {
        await same.focus();
        return same.navigate(url).catch(() => undefined);
      }
      return self.clients.openWindow(url);
    })(),
  );
});
