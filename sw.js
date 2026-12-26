// Stem en lettertypes blijven bewaard; de app zelf wordt steeds ververst.
const C = 'sjonnie-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('sjonnie-') && x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fixed = /\/(voice|fonts)\//.test(u.pathname) && !/tts-worker/.test(u.pathname);
  const net = async () => { const r = await fetch(e.request); if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(C).then(x => x.put(e.request, c)).catch(() => {})); } return r; };
  e.respondWith(fixed ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true })));
});
