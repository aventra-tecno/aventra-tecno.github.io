// Aventra Agenda · service worker (network-first supaya update langsung terpakai)
const VERSION = 'agenda-v1.8.1';
const SHELL = ['./', 'index.html', 'css/raker.css?v=1.8.1', 'css/agenda.css?v=1.8.1', 'js/schedule.js?v=1.8.1', 'js/app.js?v=1.8.1', 'js/raker.js?v=1.8.1', 'js/pengingat.js?v=1.8.1', 'js/order.js?v=1.8.1', 'js/anggota.js?v=1.8.1', 'img/icon-192.png', 'img/logo-light.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('agenda-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/agenda/') || u.pathname.endsWith('config.json')) return;
  // 'no-cache' = selalu tanya server, supaya versi baru tidak tertahan simpanan browser 10 menit
  e.respondWith(fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { cache: 'no-cache' }).then((res) => { const c = res.clone(); caches.open(VERSION).then((x) => x.put(e.request, c)); return res; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.includes('/agenda/') && 'focus' in c) return c.focus();
    return self.clients.openWindow('/agenda/');
  }));
});
