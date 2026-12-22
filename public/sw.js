// Network-first service worker: always fresh online, still playable offline. The hashed files under assets/ come from
// the cache first, and those of older versions are deleted (prune).
// Only this site's own files are cached; requests to other origins (e.g. analytics) pass through untouched.
// Leaderboard API calls (api/…) are never cached: they must always be live.
// v2: drops copies of the home page that older versions could store under the name of a missing file.
const CACHE = 'synapse-dojo-v2';
const API = new URL('api/', self.registration.scope).href;
const DUELS = new URL('d/', self.registration.scope).href;
const FILES = new URL('assets/', self.registration.scope).href;
// The hashed files of this version, written here by scripts/build-sw.mjs at each build.
const ASSETS = [];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

/** A page without its parameters: ?play, ?duel or ?sudoku open the same file, which is kept once. */
const pageOf = (url) => url.split(/[?#]/)[0];
/** The hashed files a page asks for. */
const assetsIn = (html) => [...html.matchAll(/assets\/([\w.-]+)/g)].map((m) => m[1]);

/**
 * Deletes what older versions left in the cache: the hashed files this build no longer has, the pages that need them
 * and the copies of pages kept under an address with parameters. Run when Home arrives from the network, and only if
 * it belongs to this build: the Home kept for offline use then never loses its files.
 */
async function prune(cache, home) {
  const current = new Set(ASSETS);
  const needed = assetsIn(home);
  if (!needed.length || !needed.every((name) => current.has(name))) return;
  const keys = await cache.keys();
  const stale = keys.filter((r) => r.url.startsWith(FILES) && !current.has(r.url.slice(FILES.length)));
  const copies = keys.filter((r) => r.url.includes('?'));
  for (const r of [...stale, ...copies]) await cache.delete(r);
  if (!stale.length) return;
  for (const r of await cache.keys()) {
    const res = await cache.match(r);
    if (!(res?.headers.get('content-type') ?? '').includes('text/html')) continue;
    if (assetsIn(await res.text()).some((name) => !current.has(name))) await cache.delete(r);
  }
}

self.addEventListener('fetch', (e) => {
  const { url, method, mode, destination } = e.request;
  // Duel links (/d/CODE) are private to two people and useless offline: never kept.
  if (method !== 'GET' || new URL(url).origin !== self.location.origin || url.startsWith(API) || url.startsWith(DUELS)) return;
  const page = mode === 'navigate';
  const hashed = url.startsWith(FILES);
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // A hashed file never changes: the copy kept is as good as the network's, and nothing is written again.
      const kept = hashed && (await cache.match(e.request));
      if (kept) return kept;
      try {
        const res = await fetch(e.request);
        // Only real files are cached: never an error page, nor HTML returned for a script or style.
        const html = (res.headers.get('content-type') ?? '').includes('text/html');
        if (res.ok && !(html && (hashed || ['script', 'style'].includes(destination)))) {
          const copy = res.clone();
          const home = page && pageOf(url) === self.registration.scope ? res.clone() : null;
          // Out of the answer's way; a full storage only means no offline copy.
          e.waitUntil(
            (async () => {
              await cache.put(page ? pageOf(url) : e.request, copy);
              if (home) await prune(cache, await home.text());
            })().catch(() => {}),
          );
        }
        return res;
      } catch {
        // A page opened with parameters (a notification, a shared link) is the one kept without them.
        const hit = (page && (await cache.match(pageOf(url)))) || (await cache.match(e.request)) || (page && (await cache.match(e.request, { ignoreSearch: true })));
        if (hit) return hit;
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
