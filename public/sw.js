// Built files have a hash in their name and never change, so they come from the cache. The page itself comes from the
// network first, so a new version shows up on the next visit. Projects are never touched here.
const CACHE = 'plate-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function assets(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.status === 200) await cache.put(request, res.clone()).catch(() => undefined);
  return res;
}

/** After a new page loads, drop built files that belong to older versions. */
async function page(request) {
  const cache = await caches.open(CACHE);
  try {
    // GitHub Pages lets browsers keep a page for ten minutes; `no-cache` asks the server every time.
    const res = await fetch(request.url, { cache: 'no-cache' });
    if (res.status !== 200) return res;
    const old = await cache.match('page');
    const text = await res.clone().text();
    if (old && (await old.text()) !== text) for (const key of await cache.keys()) await cache.delete(key);
    await cache.put('page', res.clone());
    return res;
  } catch {
    return (await cache.match('page')) ?? Response.error();
  }
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') e.respondWith(page(e.request));
  else if (url.pathname.includes('/assets/')) e.respondWith(assets(e.request));
});
