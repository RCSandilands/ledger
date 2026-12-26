const base = new URL('./', location).href, keyOf = f => `${base}${f}?v=${EXTRA[f]}`;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
/** A big file: from this phone if it is here, otherwise fetched once and kept. */
const pending = {};
const extra = f => pending[f] ||= (async () => {
  const c = await caches.open(DATA), k = keyOf(f), hit = await c.match(k); if (hit) return hit;
  const r = await fetch(k, { cache: 'reload' }); if (r.ok) await c.put(k, r.clone()).catch(() => {}); return r;
})().finally(() => { delete pending[f]; });
self.addEventListener('message', e => {
  if (e.data === 'activate') self.skipWaiting();
  if (e.data === 'warm') e.waitUntil((async () => { for (const f in EXTRA) await extra(f).catch(() => {}); })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('ledger-') && k !== CACHE && k !== DATA) await caches.delete(k);
  const c = await caches.open(DATA), want = new Set(Object.keys(EXTRA).map(keyOf)); for (const r of await c.keys()) if (!want.has(r.url)) await c.delete(r);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(base)) return;
  const f = e.request.url.slice(base.length).split(/[?#]/)[0]; if (EXTRA[f]) return e.respondWith(extra(f).then(r => r.clone()));
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || (e.request.mode === 'navigate' ? caches.open(CACHE).then(c => c.match('./')).then(x => x || fetch(e.request)) : fetch(e.request))));
});
