// Stem en lettertypes blijven bewaard; de app zelf wordt steeds ververst.
const C = 'sjonnie-6';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('sjonnie-') && x !== C && !x.startsWith('sjonnie-stem')).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fixed = /\/(voice|stem|fonts)\//.test(u.pathname) && !/-worker/.test(u.pathname);
  const net = async () => { const r = await fetch(e.request); if (r.ok && !/\/(stem|voice)\/.*\.wasm$/.test(u.pathname)) { const c = r.clone(); e.waitUntil(caches.open(C).then(x => x.put(e.request, c)).catch(() => {})); } return r; };
  const iso = r => { if (!r || !r.ok) return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, headers: h }); };
  e.respondWith((fixed ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true }))).then(iso));
});
