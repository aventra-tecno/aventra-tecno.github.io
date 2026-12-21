/* Aventra Agenda Desktop · panel samping: daftar, tambah/ubah, akun */
const $ = (s) => document.querySelector(s);
const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const KAT = { rapat: 'Rapat', program: 'Program', lainnya: 'Lainnya' };
const KINDS = [['once', 'Sekali'], ['interval', 'Tiap X jam'], ['daily', 'Harian'], ['weekly', 'Mingguan'], ['monthly', 'Tanggal']];
let DATA = null, FILTER = 'semua', VIEW = 'list', PROGRAMS = {}, LOADING = false;

function h(tag, attrs, kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  (kids || []).forEach((c) => { if (c != null && c !== false) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
const pad = (n) => String(n).padStart(2, '0');
const hm = (d) => pad(d.getHours()) + '.' + pad(d.getMinutes());
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
function dayLabel(d) {
  const now = new Date(), tm = new Date(now); tm.setDate(now.getDate() + 1);
  if (sameDay(d, now)) return 'Hari ini';
  if (sameDay(d, tm)) return 'Besok';
  return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
}
function toast(msg, err) { const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = 'toast'), err ? 3200 : 1800); }
function initials(name) { const p = String(name || '?').replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean); return ((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase(); }
const orgOf = (id) => (DATA && DATA.me.orgs.find((o) => o.org_id === id)) || null;
const myName = () => { const o = DATA && DATA.me.orgs[0]; return (o && o.member_nama) || (DATA && DATA.me.email) || ''; };

/* ---------- navigasi tampilan ---------- */
function go(view) {
  const order = ['list', 'form', 'me', 'detail'];
  for (const v of order) {
    const el = $('#v-' + v);
    el.classList.toggle('on', v === view);
    el.classList.toggle('left', v === 'list' && view !== 'list');
  }
  VIEW = view;
}
api.on('panel:open', async (p) => {
  $('#panel').classList.add('in');
  $('#today').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (p && p.view === 'tambah') { await load(true); openForm(); }
  else { go('list'); await load(!DATA); }
});
api.on('panel:closing', () => $('#panel').classList.remove('in'));
api.on('panel:refresh', () => { if (VIEW === 'list' && !LOADING) load(false, true); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if ($('#confirm').classList.contains('show')) return closeConfirm();
  if (VIEW !== 'list') go('list'); else api.invoke('panel:hide');
});
$('#btnClose').onclick = () => api.invoke('panel:hide');
$('#btnOpen').onclick = () => api.invoke('app:openWeb');
$('#btnRefresh').onclick = () => load(false);
$('#btnMe').onclick = () => { renderMe(); go('me'); };
$('#btnAdd').onclick = () => openForm();
$('#formBack').onclick = () => go('list');
$('#meBack').onclick = () => go('list');
$('#detBack').onclick = () => go('list');

/* ---------- data ---------- */
let LASTSIG = '';
async function load(showSpinner, silent) {
  LOADING = true;
  const rb = $('#btnRefresh'); if (!silent) rb.classList.add('spin');
  if (showSpinner) $('#list').replaceChildren(h('div', { class: 'empty' }, [h('div', { class: 'spinner' })]));
  const d = await api.invoke('panel:data');
  rb.classList.remove('spin'); LOADING = false;
  if (!d.ok) { if (!silent) $('#list').replaceChildren(h('div', { class: 'errbox', text: 'Gagal memuat: ' + d.msg })); return; }
  // muat ulang otomatis (tiap 30 dtk): kalau isinya sama, jangan gambar ulang -> tidak berkedip
  const sig = JSON.stringify([d.reminders, d.states, d.orgs, new Date().getMinutes()]);
  const same = sig === LASTSIG; LASTSIG = sig;
  if (silent && same && DATA) return;
  $('#list').classList.toggle('noanim', !!silent && !!DATA);
  DATA = d;
  $('#avatarTxt').textContent = initials(myName());
  $('#btnMe').title = 'Akun: ' + myName();
  renderList();
  if (VIEW === 'me') renderMe();
}

/* ---------- daftar ---------- */
function whenOf(r) {
  const st = DATA.states[r.id] || {};
  const now = new Date();
  if (st.snooze_until && new Date(st.snooze_until) > now) return { t: new Date(st.snooze_until), snoozed: true };
  if (r.active && r.next_run_at) return { t: new Date(r.next_run_at), snoozed: false };
  return { t: null, snoozed: false };
}
function renderList() {
  const now = new Date();
  const all = DATA.reminders.map((r) => ({ r, ...whenOf(r) }));
  const aktif = all.filter((x) => x.t);
  const weekEnd = new Date(now); weekEnd.setDate(now.getDate() + 7);
  $('#stats').replaceChildren(
    h('div', { class: 'stat gold' }, [h('b', { text: String(aktif.filter((x) => sameDay(x.t, now)).length) }), h('span', { text: 'hari ini' })]),
    h('div', { class: 'stat' }, [h('b', { text: String(aktif.filter((x) => x.r.kategori === 'rapat' && x.t <= weekEnd).length) }), h('span', { text: 'rapat 7 hari' })]),
    h('div', { class: 'stat' }, [h('b', { text: String(aktif.length) }), h('span', { text: 'aktif' })])
  );
  const F = [['semua', 'Semua'], ['hari', 'Hari ini'], ['rapat', 'Rapat'], ['program', 'Program'], ['lainnya', 'Lainnya'], ['saya', 'Saya'], ['auto', 'Otomatis']];
  $('#filters').replaceChildren(...F.map(([k, l]) => h('button', { class: 'chip' + (FILTER === k ? ' on' : ''), text: l, onclick: () => { FILTER = k; renderList(); } })));

  let list = all.filter((x) => {
    if (FILTER === 'hari') return x.t && sameDay(x.t, now);
    if (['rapat', 'program', 'lainnya'].includes(FILTER)) return x.r.kategori === FILTER;
    if (FILTER === 'saya') return x.r.created_by === DATA.me.email;
    if (FILTER === 'auto') return x.r.source === 'auto';
    return true;
  });
  const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
  const groups = [['Hari ini', (x) => x.t && sameDay(x.t, now), 'today'], ['Besok', (x) => x.t && sameDay(x.t, tomorrow)],
    ['7 hari ke depan', (x) => x.t && x.t <= weekEnd]];
  // sisanya dikelompokkan per bulan: JANUARI, FEBRUARI, ... (tahun ditulis bila beda tahun)
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const mk = (t) => t.getFullYear() * 100 + t.getMonth();
  const months = [...new Set(list.filter((x) => x.t && x.t > weekEnd).map((x) => mk(x.t)))].sort((a, b) => a - b);
  months.forEach((k) => {
    const y = Math.floor(k / 100), m = k % 100;
    groups.push([BLN[m] + (y !== now.getFullYear() ? ' ' + y : '') + (y === now.getFullYear() && m === now.getMonth() ? ' (sisa bulan ini)' : ''), (x) => x.t && mk(x.t) === k, 'month']);
  });
  groups.push(['Nonaktif / sudah lewat', () => true]);
  list.sort((a, b) => (a.t ? a.t.getTime() : 9e15) - (b.t ? b.t.getTime() : 9e15));
  const out = [], used = new Set();
  for (const [label, fn, cls] of groups) {
    const g = list.filter((x) => !used.has(x.r.id) && fn(x));
    g.forEach((x) => used.add(x.r.id));
    if (!g.length) continue;
    out.push(h('div', { class: 'grp' + (cls ? ' ' + cls : '') }, [label, h('em', { text: String(g.length) })]));
    g.forEach((x, i) => out.push(itemCard(x, i)));
  }
  if (!out.length) {
    out.push(h('div', { class: 'empty' }, [h('div', { class: 'big', text: FILTER === 'semua' ? '🗓️' : '🔍' }),
      h('b', { text: FILTER === 'semua' ? 'Belum ada pengingat' : 'Tidak ada untuk filter ini' }),
      h('div', { text: FILTER === 'semua' ? 'Tekan "Tambah pengingat" untuk membuat yang pertama.' : 'Coba filter lain.' })]));
  }
  $('#list').replaceChildren(...out);
}
function itemCard(x, i) {
  const r = x.r, o = orgOf(r.org_id), f = Sched.friendly(r);
  const info = [f.typ !== f.list ? f.typ : '', f.untuk ? 'untuk ' + f.untuk : ''].filter(Boolean);
  if (DATA.me.orgs.length > 1 && o) info.unshift(o.nama);
  if (!f.auto && r.kind !== 'once') info.push(Sched.describe(r).split(' · ')[0]);
  return h('div', { class: 'item k-' + r.kategori + (f.auto ? ' auto' : '') + (x.t ? '' : ' off'), style: 'animation-delay:' + Math.min(i, 8) * 25 + 'ms', onclick: () => (r.can_manage ? openForm(r) : openDetail(r)) }, [
    // waktu
    h('div', { class: 'it-top' }, [
      h('span', { class: 'time', text: x.t ? hm(x.t) : '—' }),
      h('span', { class: 'day', text: x.t ? dayLabel(x.t) : (r.last_run_at ? 'terakhir ' + dayLabel(new Date(r.last_run_at)) : 'nonaktif') }),
      x.t && dayLabel(x.t) !== Sched.relDay(x.t) ? h('span', { class: 'rel', text: Sched.relDay(x.t) }) : null,
    ]),
    // keterangan
    h('div', { class: 'it-kind', text: f.list }),
    h('div', { class: 'it-title', text: f.what }),
    h('div', { class: 'it-meta' }, [info.length ? h('span', { text: info.join(' · ') }) : null, r.lokasi ? h('span', { class: 'lok', text: '📍 ' + r.lokasi }) : null]),
    x.snoozed ? h('span', { class: 'snz', text: '⏸ Ditunda' }) : null,
  ]);
}

/* ---------- detail (hanya baca) ---------- */
function openDetail(r) {
  const x = whenOf(r);
  $('#detail').replaceChildren(
    h('span', { class: 'pill ' + r.kategori, style: 'margin:0', text: KAT[r.kategori] || 'Lainnya' }),
    h('div', { class: 'det-title', text: Sched.friendly(r).what }),
    h('div', { class: 'sec' }, [
      kv('Berikutnya', x.t ? dayLabel(x.t) + ', ' + hm(x.t) : 'Tidak ada'),
      kv('Jadwal', Sched.describe(r)), kv('Untuk', r.tgt || (r.target === 'Semua' ? 'Semua divisi' : r.target)),
      r.lokasi ? kv('Tempat / link', r.lokasi) : null, kv('Dibuat oleh', r.source === 'auto' ? 'Otomatis dari Program/Goals' : r.created_by),
    ]),
    r.note ? h('div', { class: 'det-note', text: r.note }) : null,
    h('div', { class: 'lockinfo', text: r.source === 'auto' ? '⚙ Dibuat otomatis dari tanggal & PIC di Program/Goals. Ubah tanggal atau PIC-nya di web (tombol Buka).' : '🔒 Pengingat ini dibuat orang lain. Hanya pembuatnya atau admin yang bisa mengubah.' })
  );
  go('detail');
}
function kv(k, v) { return h('div', { class: 'kv' }, [h('span', { text: k }), typeof v === 'string' ? h('b', { text: v }) : v]); }

/* ---------- akun ---------- */
function renderMe() {
  if (!DATA) return;
  const name = myName();
  const isAdmin = DATA.me.orgs.some((o) => o.role === 'admin');
  const kids = [h('div', { class: 'me-card' }, [
    h('div', { class: 'me-av', text: initials(name) }),
    h('div', { class: 'me-name', text: name }),
    h('div', { class: 'me-mail', text: DATA.me.email }),
    h('span', { class: 'role' + (isAdmin ? ' admin' : ''), text: isAdmin ? '★ Admin' : 'Anggota' }),
  ])];
  DATA.me.orgs.forEach((o) => {
    kids.push(h('div', { class: 'sec' }, [h('h4', { text: o.nama }),
      kv('Login sebagai', o.role === 'admin' ? 'Admin' : 'Anggota'),
      kv('Divisi', o.divisi.length ? h('div', { class: 'dchips' }, o.divisi.map((d) => h('span', { class: 'dchip', text: d }))) : (o.role === 'admin' ? 'Semua (admin)' : '—')),
      kv('Suara bawaan', '🔊 ' + Sched.soundInfo(o.org_sound)[1]),
      kv('Jabatan', o.member_jabatan || '— (isi di web › Anggota)'),
      kv('Popup muncul untuk', o.role === 'admin' && !o.divisi.length ? 'Pengingat "Semua"' : ['Semua', ...o.divisi].join(', ')),
    ]));
  });
  const sw = h('label', { class: 'switch' }, [h('input', { type: 'checkbox', checked: DATA.paused, onchange: async (e) => { DATA.paused = await api.invoke('app:pause', e.target.checked); toast(DATA.paused ? 'Semua pengingat dijeda' : 'Pengingat aktif lagi'); } }), h('i')]);
  kids.push(h('div', { class: 'sec' }, [h('h4', { text: 'Komputer ini' }), kv('Perangkat', DATA.device.replace(/^PC /, '')), kv('Jeda semua pengingat', sw)]));
  kids.push(updateSec());
  kids.push(h('div', { class: 'acts' }, [
    h('button', { class: 'act', onclick: () => api.invoke('app:testPopup') }, ['🔔  Uji popup']),
    h('button', { class: 'act', onclick: () => api.invoke('app:openWeb') }, ['🌐  Buka web Aventra Agenda (lengkap)']),
    h('button', { class: 'act', onclick: () => api.invoke('app:switchAccount') }, ['⇄  Ganti akun']),
    h('button', { class: 'act out', onclick: () => confirmBox('Keluar dari akun ' + DATA.me.email + '? Popup pengingat berhenti sampai Anda masuk lagi.', 'Keluar', () => api.invoke('login:logout')) }, ['⏻  Keluar akun']),
  ]));
  kids.push(h('div', { class: 'ver', text: 'Aventra Agenda untuk Windows · v' + DATA.version }));
  $('#me').replaceChildren(...kids);
}

function updateSec() {
  const u = DATA.update || {};
  const txt = { checking: 'Sedang mengecek…', downloading: 'Mengunduh v' + u.latest + ' di latar belakang…', ready: 'v' + u.latest + ' siap dipasang', installing: 'Memasang…',
    uptodate: 'Sudah versi terbaru', error: 'Gagal mengecek: ' + (u.error || ''), dev: 'Mode pengembangan', idle: 'Dicek otomatis setiap 6 jam' }[u.status] || 'Dicek otomatis setiap 6 jam';
  const btn = u.status === 'ready'
    ? h('button', { class: 'primary', style: 'height:40px;margin-top:10px', text: '⬆ Pasang sekarang (aplikasi dibuka ulang)', onclick: () => api.invoke('update:install') })
    : h('button', { class: 'act', style: 'width:100%;margin-top:10px;justify-content:center', disabled: ['checking', 'downloading', 'installing'].includes(u.status),
        text: '↻ Cek pembaruan', onclick: async () => { DATA.update = { ...u, status: 'checking' }; renderMe(); DATA.update = await api.invoke('update:check'); renderMe(); } });
  return h('div', { class: 'sec' }, [h('h4', { text: 'Pembaruan aplikasi' }), kv('Versi terpasang', 'v' + (u.current || DATA.version)),
    kv('Status', h('b', { class: u.status === 'ready' ? 'upd-ready' : '', text: txt })),
    u.status === 'ready' ? h('div', { class: 'lockinfo', text: 'Kalau tidak dipasang sekarang, pembaruan dipasang otomatis saat aplikasi dibuka berikutnya (mis. saat Windows menyala).' }) : null, btn]);
}
api.on('update:status', (u) => { if (!DATA) return; DATA.update = u; if (VIEW === 'me') renderMe(); });

/* ---------- suara ---------- */
const isAdminOf = (id) => { const o = orgOf(id); return !!o && o.role === 'admin'; };
let AUD = null;
function playSound(id) {
  const file = Sched.soundInfo(id || 'bawaan')[2];
  try { if (AUD) AUD.pause(); } catch (_) {}
  if (!file) { try { const c = new AudioContext(), t = c.currentTime; [0, .22, .44].forEach((dt, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = i === 2 ? 1046 : 880; g.gain.setValueAtTime(.0001, t + dt); g.gain.exponentialRampToValueAtTime(.35, t + dt + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dt + .2); o.connect(g).connect(c.destination); o.start(t + dt); o.stop(t + dt + .22); }); } catch (_) {} return; }
  AUD = new Audio('../assets/sounds/' + file); AUD.play().catch(() => {});
}

/* ---------- konfirmasi ---------- */
let confirmFn = null;
function confirmBox(msg, yes, fn) { $('#confirmMsg').textContent = msg; $('#confirmYes').textContent = yes; confirmFn = fn; $('#confirm').classList.add('show'); }
function closeConfirm() { $('#confirm').classList.remove('show'); confirmFn = null; }
$('#confirmNo').onclick = closeConfirm;
$('#confirmYes').onclick = () => { const f = confirmFn; closeConfirm(); if (f) f(); };

/* ---------- formulir tambah / ubah ---------- */
async function openForm(r) {
  if (!DATA) await load(true);
  const editing = !!r;
  const orgs = DATA.me.orgs;
  const now = new Date();
  const dflt = new Date(now.getTime() + 3600000); dflt.setMinutes(0, 0, 0);
  const once = r && r.once_at ? new Date(r.once_at) : dflt;
  const f = {
    org_id: r ? r.org_id : orgs[0].org_id, title: r ? r.title : '', note: (r && r.note) || '', kategori: r ? r.kategori : 'rapat',
    target: r ? r.target : 'Semua', targets: r ? (r.targets && r.targets.length ? r.targets.slice() : (r.target && r.target !== 'Semua' ? [r.target] : [])) : [], lokasi: (r && r.lokasi) || '', row_id: (r && r.row_id) || '', kind: r ? r.kind : 'once',
    onceDate: ymd(once), onceTime: hm(once).replace('.', ':'),
    ih: r && r.interval_minutes ? Math.floor(r.interval_minutes / 60) : 2, im: r && r.interval_minutes ? r.interval_minutes % 60 : 0,
    win: !!(r && r.window_start), ws: ((r && r.window_start) || '08:00').slice(0, 5), we: ((r && r.window_end) || '17:00').slice(0, 5),
    weekdays: (r && r.weekdays) ? r.weekdays.slice() : [], month_days: (r && r.month_days) ? r.month_days.slice() : [],
    times: (r && r.times) ? r.times.slice() : [], newTime: '09:00', end_date: (r && r.end_date) || '', sound: (r && r.sound) || '',
  };
  $('#formTitle').textContent = editing ? 'Ubah pengingat' : 'Pengingat baru';

  // semua anggota boleh memilih beberapa divisi tujuan (misal undangan rapat)
  const allDivisi = () => { const o = orgOf(f.org_id); const t = o ? (o.org_divisi || []).slice() : []; f.targets.forEach((x) => { if (!t.includes(x)) t.push(x); }); return t; };
  const syncTarget = () => { f.target = f.targets.length ? f.targets[0] : 'Semua'; };
  const build = () => {
    const o = { org_id: f.org_id, title: f.title.trim(), note: f.note.trim() || null, kategori: f.kategori, target: f.targets.length ? f.targets[0] : 'Semua', targets: f.targets.slice(),
      lokasi: f.kategori === 'rapat' ? (f.lokasi.trim() || null) : null, row_id: f.kategori === 'program' ? (f.row_id || null) : null, kind: f.kind,
      once_at: null, interval_minutes: null, window_start: null, window_end: null, times: null, weekdays: null, month_days: null,
      end_date: f.kind !== 'once' ? (f.end_date || null) : null };
    if (isAdminOf(f.org_id)) o.sound = f.sound || null;
    const im = (+f.ih || 0) * 60 + (+f.im || 0);
    o.start_at = editing && r.kind === 'interval' && f.kind === 'interval' && r.interval_minutes === im ? r.start_at : new Date().toISOString();
    const times = f.times.length ? f.times.slice() : [f.newTime];
    if (f.kind === 'once') o.once_at = f.onceDate && f.onceTime ? new Date(f.onceDate + 'T' + f.onceTime).toISOString() : null;
    if (f.kind === 'interval') { o.interval_minutes = im; if (f.win) { o.window_start = f.ws; o.window_end = f.we; } o.weekdays = f.weekdays.length ? f.weekdays.slice() : null; }
    if (f.kind === 'daily') o.times = times;
    if (f.kind === 'weekly') { o.times = times; o.weekdays = f.weekdays.slice(); }
    if (f.kind === 'monthly') { o.times = times; o.month_days = f.month_days.slice().sort((a, b) => a - b); }
    return o;
  };
  const check = (o) => {
    if (!o.title) return 'Isi judul pengingat.';
    if (o.kind === 'once' && !o.once_at) return 'Pilih tanggal & jam.';
    if (o.kind === 'interval' && o.interval_minutes < 15) return 'Interval minimal 15 menit.';
    if (o.kind === 'interval' && o.window_start && o.window_start >= o.window_end) return 'Jam mulai harus sebelum jam selesai.';
    if (o.kind === 'weekly' && !o.weekdays.length) return 'Pilih minimal satu hari.';
    if (o.kind === 'monthly' && !o.month_days.length) return 'Pilih minimal satu tanggal.';
    return null;
  };

  const form = $('#form');
  const seg = (items, cur, cls, onPick) => h('div', { class: 'seg ' + (cls || '') }, items.map(([k, l]) => h('button', { type: 'button', class: (k === cur ? 'on ' : '') + k, text: l, onclick: () => onPick(k) })));
  const input = (key, attrs) => { const e = h('input', { type: 'text', ...attrs }); e.value = f[key]; e.addEventListener('input', () => { f[key] = e.value; updPrev(); }); return e; };
  const select = (key, opts, onChange) => { const s = h('select', {}, opts.map(([v, l]) => h('option', { value: v, text: l }))); s.value = f[key]; s.addEventListener('change', () => { f[key] = s.value; if (onChange) onChange(); updPrev(); }); return s; };
  const preview = h('div', { class: 'preview' });

  async function draw() {
    const kids = [];
    if (orgs.length > 1) kids.push(h('span', { class: 'fl', text: 'Organisasi' }), select('org_id', orgs.map((o) => [o.org_id, o.nama]), () => { f.target = 'Semua'; f.targets = []; f.row_id = ''; draw(); }));
    kids.push(h('span', { class: 'fl', text: 'Judul' }), input('title', { placeholder: f.kategori === 'rapat' ? 'contoh: Rapat evaluasi mingguan' : 'contoh: Kirim laporan bulanan', maxlength: 160 }));
    kids.push(h('span', { class: 'fl', text: 'Kategori' }), seg([['rapat', 'Rapat'], ['program', 'Program kerja'], ['lainnya', 'Lainnya']], f.kategori, 'kat', (k) => { f.kategori = k; draw(); }));
    const myDiv = (orgOf(f.org_id) || {}).divisi || [];
    kids.push(h('span', { class: 'fl', text: 'Untuk divisi (bisa lebih dari satu)' }), h('div', { class: 'pick tgt' }, [
      h('button', { type: 'button', class: f.targets.length ? '' : 'on', text: 'Semua divisi', onclick: () => { f.targets = []; syncTarget(); draw(); } }),
      ...allDivisi().map((t) => h('button', { type: 'button', class: (f.targets.includes(t) ? 'on' : '') + (myDiv.includes(t) ? ' mine' : ''), text: (f.targets.includes(t) ? '✓ ' : '') + t,
        onclick: () => { f.targets = f.targets.includes(t) ? f.targets.filter((z) => z !== t) : [...f.targets, t]; syncTarget(); draw(); } }))]));
    if (f.kategori === 'rapat') kids.push(h('span', { class: 'fl', text: 'Tempat / link rapat' }), input('lokasi', { placeholder: 'Ruang rapat / link Zoom / Meet' }));
    if (f.kategori === 'program') {
      if (!PROGRAMS[f.org_id]) PROGRAMS[f.org_id] = await api.invoke('panel:programs', f.org_id);
      const o = orgOf(f.org_id);
      const progs = PROGRAMS[f.org_id].filter((p) => o.role === 'admin' || o.divisi.includes(p.divisi) || p.id === f.row_id);
      kids.push(h('span', { class: 'fl', text: 'Program terkait (opsional)' }), select('row_id', [['', '— tidak terkait program —'], ...progs.map((p) => [p.id, p.divisi + ' · ' + p.program])], () => {
        const p = progs.find((x) => x.id === f.row_id);
        if (p && !f.title.trim()) { f.title = p.program; draw(); }
      }));
    }
    kids.push(h('span', { class: 'fl', text: 'Catatan' }), (() => { const t = h('textarea', { placeholder: 'Agenda, bahan yang dibawa, dll. (opsional)' }); t.value = f.note; t.addEventListener('input', () => (f.note = t.value)); return t; })());
    if (isAdminOf(f.org_id)) {
      const og = orgOf(f.org_id);
      kids.push(h('span', { class: 'fl', text: 'Suara pengingat' }), h('div', { class: 'row' }, [
        (() => { const s = select('sound', [['', 'Ikut bawaan (' + Sched.soundInfo(og.org_sound)[1] + ')'], ...Sched.SOUNDS.map((x) => [x[0], x[1]])]); s.classList.add('grow'); return s; })(),
        h('button', { type: 'button', class: 'addt', text: '▶ Dengar', onclick: () => playSound(f.sound || og.org_sound) })]));
    }
    kids.push(h('span', { class: 'fl', text: 'Jadwal' }), seg(KINDS, f.kind, 'small', (k) => { f.kind = k; draw(); }));

    if (f.kind === 'once') {
      kids.push(h('div', { class: 'row', style: 'margin-top:10px' }, [input('onceDate', { type: 'date', class: 'grow' }), input('onceTime', { type: 'time', style: 'width:120px' })]));
      const q = (label, fn) => h('button', { type: 'button', text: label, onclick: () => { const d = fn(); f.onceDate = ymd(d); f.onceTime = hm(d).replace('.', ':'); draw(); } });
      const at = (addDays, H, M) => { const d = new Date(); d.setDate(d.getDate() + addDays); d.setHours(H, M || 0, 0, 0); return d; };
      const nextMon = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); d.setHours(9, 0, 0, 0); return d; };
      kids.push(h('div', { class: 'quick' }, [q('30 menit lagi', () => new Date(Date.now() + 1800000)), q('1 jam lagi', () => { const d = new Date(Date.now() + 3600000); d.setSeconds(0, 0); return d; }),
        q('Besok 09.00', () => at(1, 9)), q('Senin 09.00', nextMon)]));
    }
    if (f.kind === 'interval') {
      kids.push(h('div', { class: 'row', style: 'margin-top:10px' }, [input('ih', { type: 'number', min: 0, max: 168, style: 'width:72px' }), h('span', { text: 'jam' }), input('im', { type: 'number', min: 0, max: 59, style: 'width:72px' }), h('span', { text: 'menit' })]));
      const cb = h('input', { type: 'checkbox', checked: f.win, onchange: (e) => { f.win = e.target.checked; draw(); } });
      kids.push(h('label', { class: 'chk' }, [cb, 'Hanya di jam kerja']));
      if (f.win) kids.push(h('div', { class: 'row', style: 'margin-top:6px' }, [input('ws', { type: 'time', class: 'grow' }), h('span', { text: 's/d' }), input('we', { type: 'time', class: 'grow' })]));
      kids.push(h('span', { class: 'fl', text: 'Hari aktif (kosong = setiap hari)' }), dayPick());
    }
    if (f.kind === 'weekly') kids.push(h('span', { class: 'fl', text: 'Pilih hari' }), dayPick());
    if (f.kind === 'monthly') {
      kids.push(h('span', { class: 'fl', text: 'Tanggal tiap bulan' }), h('div', { class: 'pick dates' }, Array.from({ length: 31 }, (_, i) => i + 1).map((n) =>
        h('button', { type: 'button', class: f.month_days.includes(n) ? 'on' : '', text: String(n), onclick: (e) => { toggle(f.month_days, n); e.target.classList.toggle('on'); updPrev(); } }))));
    }
    if (['daily', 'weekly', 'monthly'].includes(f.kind)) {
      kids.push(h('span', { class: 'fl', text: 'Jam muncul' }), h('div', { class: 'row' }, [input('newTime', { type: 'time', class: 'grow' }),
        h('button', { type: 'button', class: 'addt', text: '+ Tambah jam', onclick: () => { if (f.newTime && !f.times.includes(f.newTime)) f.times.push(f.newTime); f.times.sort(); draw(); } })]));
      if (f.times.length) kids.push(h('div', { class: 'tchips' }, f.times.map((t) => h('span', { class: 'tchip' }, [t.replace(':', '.'), h('button', { type: 'button', text: '✕', onclick: () => { f.times = f.times.filter((x) => x !== t); draw(); } })]))));
    }
    if (f.kind !== 'once') kids.push(h('span', { class: 'fl', text: 'Berhenti setelah tanggal (opsional)' }), input('end_date', { type: 'date' }));
    kids.push(preview);
    if (editing) {
      kids.push(h('div', { class: 'more' }, [
        h('button', { type: 'button', text: r.active ? '⏸ Nonaktifkan' : '▶ Aktifkan lagi', onclick: async () => { const res = await api.invoke('rem:toggle', r.id); if (!res.ok) return toast(res.msg, true); toast(res.active ? 'Diaktifkan' : 'Dinonaktifkan'); await load(false); go('list'); } }),
        h('button', { type: 'button', class: 'del', text: '🗑 Hapus', onclick: () => confirmBox('Hapus pengingat "' + r.title + '"?', 'Hapus', async () => { const res = await api.invoke('rem:delete', r.id); if (!res.ok) return toast(res.msg, true); toast('Pengingat dihapus'); await load(false); go('list'); }) }),
      ]));
    }
    const top = form.scrollTop;
    form.replaceChildren(...kids);
    form.scrollTop = top;
    updPrev();
  }
  function dayPick() {
    return h('div', { class: 'pick days' }, [1, 2, 3, 4, 5, 6, 0].map((n) => h('button', { type: 'button', class: f.weekdays.includes(n) ? 'on' : '', text: DAYS[n], onclick: (e) => { toggle(f.weekdays, n); e.target.classList.toggle('on'); updPrev(); } })));
  }
  function toggle(arr, v) { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
  function updPrev() {
    const o = build(), e = check(o);
    if (e && o.title) { preview.className = 'preview bad'; preview.textContent = e; return; }
    const nx = e ? null : Sched.computeNext(o, new Date());
    if (!nx) { preview.className = 'preview bad'; preview.textContent = e || 'Waktunya sudah lewat / tidak ada jadwal berikutnya.'; return; }
    const n2 = o.kind !== 'once' ? Sched.computeNext(o, nx) : null;
    preview.className = 'preview';
    preview.textContent = '⏭ Muncul ' + dayLabel(nx).toLowerCase() + ' ' + hm(nx) + (n2 ? ', lalu ' + dayLabel(n2).toLowerCase() + ' ' + hm(n2) : '') + ' · ' + (o.target === 'Semua' ? 'semua divisi' : 'divisi ' + o.targets.join(', '));
  }

  const saveBtn = h('button', { class: 'primary', text: editing ? 'Simpan perubahan' : 'Simpan pengingat' });
  saveBtn.onclick = async () => {
    const o = build(), e = check(o);
    if (e) return toast(e, true);
    if (!Sched.computeNext(o, new Date())) return toast('Waktunya sudah lewat — pilih waktu lain.', true);
    saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan…';
    const res = await api.invoke('rem:save', { id: editing ? r.id : null, data: o });
    saveBtn.disabled = false; saveBtn.textContent = editing ? 'Simpan perubahan' : 'Simpan pengingat';
    if (!res.ok) return toast('Gagal menyimpan: ' + res.msg, true);
    toast(editing ? 'Pengingat diperbarui ✓' : 'Pengingat tersimpan ✓');
    FILTER = 'semua'; await load(false); go('list');
  };
  $('#formFt').replaceChildren(h('button', { class: 'ghost', text: 'Batal', onclick: () => go('list') }), saveBtn);
  form.scrollTop = 0;
  await draw();
  go('form');
  if (!editing) setTimeout(() => { const t = form.querySelector('input[maxlength="160"]'); if (t) t.focus(); }, 240);
}
