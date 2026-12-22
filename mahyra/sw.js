/* =====================================================================
   Mahyra Massage — Service Worker
   Menyimpan kerangka aplikasi supaya terbuka cepat, dan menampilkan
   notifikasi saat ada penugasan baru.

   Berada di app.aventra.id/mahyra/, sejajar dengan office.html dan
   terapis.html. Semua alamat dihitung dari folder ini (cakupan /mahyra/),
   jadi tidak bentrok dengan aplikasi lain di app.aventra.id.
   ===================================================================== */
const VERSI = 'mahyra-v6';
const INTI  = ['logo.png', 'icon-192.png', 'icon-512.png', 'icon-badge.png',
               'manifest-office.json', 'manifest-terapis.json'];

/* '/terapis' (dari notifikasi server lama) atau 'terapis' -> .../mahyra/terapis */
function keAlamat(u) {
  if (!u) u = 'terapis';
  if (/^https?:/i.test(u)) return u;
  const dasar = new URL(self.registration.scope).pathname;   // /mahyra/
  if (u.startsWith(dasar)) return new URL(u, self.location.origin).href;
  return new URL(u.replace(/^\/+/, ''), self.registration.scope).href;
}

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(INTI).catch(() => {})));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const kunci = await caches.keys();
    await Promise.all(kunci.filter(k => k !== VERSI).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* Jaringan didahulukan agar data selalu segar; cache dipakai bila jaringan mati. */
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;          // Supabase & CDN lewat jaringan
  if (!url.href.startsWith(self.registration.scope)) return; // aplikasi lain di domain ini

  e.respondWith((async () => {
    try {
      const jawab = await fetch(e.request);
      if (jawab && jawab.status === 200) {
        const salinan = jawab.clone();
        caches.open(VERSI).then(c => c.put(e.request, salinan));
      }
      return jawab;
    } catch (_) {
      const tersimpan = await caches.match(e.request);
      if (tersimpan) return tersimpan;
      return (await caches.match(keAlamat('terapis'))) || (await caches.match(keAlamat('office'))) || Response.error();
    }
  })());
});

/* Pesan dorong dari server — tetap muncul walau aplikasi tertutup */
self.addEventListener('push', e => {
  let d = { judul: 'Mahyra Relaksia', pesan: '', url: 'terapis' };
  try { if (e.data) d = { ...d, ...e.data.json() }; }
  catch (_) { if (e.data) d.pesan = e.data.text(); }

  e.waitUntil(self.registration.showNotification(d.judul, {
    body: d.pesan,
    icon: 'icon-192.png',
    badge: 'icon-badge.png',
    tag: 'mahyra-' + (d.tipe || 'info'),
    renotify: true,
    silent: false,                       // pakai nada notifikasi perangkat
    vibrate: [120, 70, 120, 70, 180],
    requireInteraction: d.tipe === 'order',
    actions: [{ action: 'buka', title: 'Buka' }],
    data: { url: keAlamat(d.url) }
  }));
});

/* Bila langganan diperbarui peramban, daftarkan ulang */
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    const daftar = await self.clients.matchAll({ includeUncontrolled: true });
    daftar.forEach(c => c.postMessage({ tipe: 'push-berubah' }));
  })());
});

/* Notifikasi dari halaman (dipakai portal terapis saat ada orderan baru) */
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.tipe !== 'notif') return;
  self.registration.showNotification(d.judul || 'Mahyra Relaksia', {
    body: d.pesan || '',
    icon: 'icon-192.png',
    badge: 'icon-badge.png',
    tag: d.tag || 'mahyra',
    renotify: true,
    silent: false,
    vibrate: [120, 70, 120],
    data: { url: keAlamat(d.url) }
  });
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tujuan = keAlamat(e.notification.data && e.notification.data.url);
  e.waitUntil((async () => {
    const daftar = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of daftar) {
      if (c.url.split('#')[0].split('?')[0] === tujuan.split('#')[0].split('?')[0] && 'focus' in c) return c.focus();
    }
    return self.clients.openWindow(tujuan);
  })());
});
