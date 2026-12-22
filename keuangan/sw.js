// Aventra Keuangan: selalu ambil versi terbaru, simpanan hanya dipakai saat offline.
// Data order (Supabase & Apps Script) tidak pernah disimpan di sini.
const CACHE = 'keuangan-v1.4.0';
// Login & alamat database dibaca dari /agenda/config.json (tidak disimpan di sini).
const SHELL = ['./', 'app.css?v=1.4.0', 'kas.js?v=1.4.0', 'app.js?v=1.4.0', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('keuangan-') && x !== CACHE).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/keuangan/')) return;
  e.respondWith(fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const s = r.clone(); caches.open(CACHE).then(c => c.put(e.request, s)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' })
    .then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
