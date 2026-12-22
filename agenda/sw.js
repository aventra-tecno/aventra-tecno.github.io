// Aventra Agenda · service worker (network-first supaya update langsung terpakai)
const VERSION = 'agenda-v1.8.0';
const SHELL = ['./', 'index.html', 'css/raker.css', 'css/agenda.css', 'js/schedule.js', 'js/app.js', 'js/raker.js', 'js/pengingat.js', 'js/order.js', 'js/anggota.js', 'img/icon-192.png', 'img/logo-light.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('agenda-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/agenda/') || u.pathname.endsWith('config.json')) return;
  e.respondWith(fetch(e.request).then((res) => { const c = res.clone(); caches.open(VERSION).then((x) => x.put(e.request, c)); return res; }).catch(() => caches.match(e.request)));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.includes('/agenda/') && 'focus' in c) return c.focus();
    return self.clients.openWindow('/agenda/');
  }));
});
