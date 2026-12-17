// Jendela web Aventra Agenda: pastikan sudah login dengan akun yang sama seperti aplikasi tray.
// Berjalan sebelum skrip halaman. Bila belum ada sesi untuk akun ini, minta sesi baru ke aplikasi lalu muat ulang.
const { ipcRenderer } = require('electron');
const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? decodeURIComponent(a.slice(k.length + 3)) : ''; };
const KEY = arg('agenda-key'), EMAIL = arg('agenda-email').toLowerCase();
try {
  if (KEY && EMAIL && !sessionStorage.getItem('ag_autologin_tried')) {
    let cur = null;
    try { cur = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) {}
    const curEmail = String((cur && cur.user && cur.user.email) || '').toLowerCase();
    if (curEmail !== EMAIL) {
      sessionStorage.setItem('ag_autologin_tried', '1');
      ipcRenderer.invoke('web:getSession').then((s) => {
        if (!s) return; // tidak ada password tersimpan: login manual sekali di web
        localStorage.setItem(KEY, JSON.stringify(s));
        location.reload();
      });
    }
  }
} catch (_) {}
