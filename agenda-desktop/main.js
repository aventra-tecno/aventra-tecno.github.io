// Aventra Agenda Desktop — aplikasi tray Windows
// Jalan diam-diam di ikon pojok kanan bawah, cek pengingat tiap 30 detik,
// popup di pojok kanan bawah untuk pengingat divisi sendiri + "Semua".
const {
  app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, shell, powerMonitor, Notification, safeStorage, session,
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createClient } = require('@supabase/supabase-js');
const Sched = require('./schedule');
const Updater = require('./updater');
const APP_VER = require('./package.json').version;

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
if (process.platform === 'win32') app.setAppUserModelId('id.aventra.agenda');

const CHECK_MS = 30000;
const DEVICE = 'PC ' + os.hostname();
const KAT = { rapat: 'Rapat', program: 'Program kerja', lainnya: 'Pengingat' };
const asset = (f) => path.join(__dirname, 'assets', f);
const win = (f) => path.join(__dirname, 'windows', f);

/* ---------------- konfigurasi & sesi (%APPDATA%\Aventra Agenda) ---------------- */
const cfgFile = () => path.join(app.getPath('userData'), 'config.json');
// catatan kejadian untuk melacak masalah: %APPDATA%\Aventra Agenda\agenda.log
function log(...a) {
  try {
    const f = path.join(app.getPath('userData'), 'agenda.log');
    if (fs.existsSync(f) && fs.statSync(f).size > 300000) fs.renameSync(f, f + '.old');
    fs.appendFileSync(f, new Date().toLocaleString('sv-SE') + '  ' + a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ') + '\n');
  } catch (_) {}
}
const sessFile = () => path.join(app.getPath('userData'), 'session.json');
function readJson(f, fb) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return fb; } }
function writeJson(f, d) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }

let cfg = null;
function loadCfg() {
  const defaults = readJson(path.join(__dirname, 'config.default.json'), {});
  cfg = { agendaUrl: 'https://app.aventra.id/agenda/', supabaseUrl: '', anonKey: '', autostart: true, paused: false, ...defaults, ...readJson(cfgFile(), {}) };
  if (process.env.AGENDA_URL) cfg.agendaUrl = process.env.AGENDA_URL;
  if (!/\/$/.test(cfg.agendaUrl)) cfg.agendaUrl += '/';
}
function saveCfg() { writeJson(cfgFile(), cfg); }

// Supabase URL & publishable key diambil dari web Agenda, jadi aplikasi tidak perlu dibangun ulang bila berubah
async function syncRemoteConfig() {
  try {
    const r = await fetch(cfg.agendaUrl + 'config.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (j.supabaseUrl && j.anonKey && !/ISI_/.test(j.supabaseUrl + j.anonKey)) {
      const changed = j.supabaseUrl !== cfg.supabaseUrl || j.anonKey !== cfg.anonKey;
      cfg.supabaseUrl = j.supabaseUrl; cfg.anonKey = j.anonKey; saveCfg();
      return { ok: true, changed };
    }
    return { ok: !!cfg.supabaseUrl, msg: 'Web Agenda belum dihubungkan ke database (config.json masih kosong).' };
  } catch (e) {
    return { ok: !!cfg.supabaseUrl, msg: 'Tidak bisa membuka ' + cfg.agendaUrl + ' (' + e.message + ')' };
  }
}

const fileStorage = {
  getItem: (k) => readJson(sessFile(), {})[k] ?? null,
  setItem: (k, v) => { const s = readJson(sessFile(), {}); s[k] = v; writeJson(sessFile(), s); },
  removeItem: (k) => { const s = readJson(sessFile(), {}); delete s[k]; writeJson(sessFile(), s); },
};

/* ---------------- state ---------------- */
let sb = null, user = null, orgs = [];
let tray = null, loginWin = null, panelWin = null, webWin = null, popupWin = null, greetWin = null, loopTimer = null;
let panelHiddenAt = 0;
let reminders = [], states = {}, lastCheck = null, lastError = null;
const queue = [];
let current = null;

function makeClient() {
  if (sb) { try { sb.auth.stopAutoRefresh(); } catch (_) {} }
  sb = createClient(cfg.supabaseUrl, cfg.anonKey, {
    auth: { storage: fileStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  sb.auth.onAuthStateChange((_e, s) => { user = s?.user || null; updateTray(); });
}
const email = () => String(user?.email || '').toLowerCase();
// PIC Program/Goals dicocokkan dengan jabatan atau nama anggota (sama seperti di database)
function picMatch(o, pic) {
  if (!o || !pic) return false;
  const jab = String(o.member_jabatan || '').toLowerCase().trim(), nm = String(o.member_nama || '').toLowerCase().trim();
  return String(pic).toLowerCase().split(/\s*(?:,|\/|&|\+|;|\s+dan\s+)\s*/).map((x) => x.trim()).filter(Boolean)
    .some((x) => (jab && x === jab) || (nm && (x === nm || x.startsWith(nm + ' ') || nm.startsWith(x + ' '))));
}
function forMe(r) {
  const o = orgs.find((x) => x.org_id === r.org_id);
  if (!o) return false;
  return r.target === 'Semua' || (o.divisi || []).includes(r.target) || (r.targets || []).some((x) => (o.divisi || []).includes(x)) || picMatch(o, r.target_pic) || r.created_by === email();
}
const remTargets = (r) => (r.targets && r.targets.length ? r.targets : (r.target && r.target !== 'Semua' ? [r.target] : []));
function tgtLabel(r) { let t = r.target === 'Semua' ? 'Semua divisi' : (remTargets(r).join(', ') || r.target || ''); if (r.target_pic) t += (t ? ' · ' : '') + 'PIC ' + r.target_pic; return t || '—'; }

/* ---------------- autostart ---------------- */
function applyAutostart() {
  if (!app.isPackaged) return;
  app.setLoginItemSettings({ openAtLogin: !!cfg.autostart, name: 'AventraAgenda', args: ['--hidden'] });
}

/* ---------------- tray ---------------- */
function trayIcon() {
  const img = nativeImage.createFromPath(asset(cfg.paused ? 'tray-paused.png' : 'tray.png'));
  const img2 = nativeImage.createFromPath(asset(cfg.paused ? 'tray-paused@2x.png' : 'tray@2x.png'));
  if (!img2.isEmpty()) img.addRepresentation({ scaleFactor: 2, buffer: img2.toPNG() });
  return img;
}
function nextUp() {
  const now = Date.now();
  return reminders.filter((r) => forMe(r) && r.active && r.next_run_at)
    .map((r) => ({ r, t: new Date(r.next_run_at).getTime() })).filter((x) => x.t >= now - 60000)
    .sort((a, b) => a.t - b.t)[0];
}
function updateTray() {
  if (!tray) return;
  tray.setImage(trayIcon());
  const nx = nextUp();
  let tip = 'Aventra Agenda';
  if (!user) tip += ' — belum login';
  else if (cfg.paused) tip += ' — dijeda';
  else if (nx) tip += `\nBerikutnya: ${Sched.friendly(nx.r).what}\n${Sched.fmtDate(nx.t)}`;
  else tip += ' — tidak ada jadwal';
  tray.setToolTip(tip.slice(0, 127));
  const org = orgs[0];
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: user ? `${email()}${org ? ' · ' + (org.role === 'admin' ? 'Admin' : (org.divisi || []).join(', ')) : ''}` : 'Belum login', enabled: false },
    { label: nx && user ? `Berikutnya: ${Sched.friendly(nx.r).what} · ${Sched.fmtDate(nx.t)}`.slice(0, 90) : 'Tidak ada jadwal berikutnya', enabled: false },
    { label: lastError ? `⚠ ${lastError}`.slice(0, 90) : (lastCheck ? `Cek terakhir ${lastCheck.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : 'Belum cek'), enabled: false },
    { type: 'separator' },
    { label: 'Pengingat saya', click: () => showPanel(), enabled: !!user },
    { label: 'Tambah pengingat…', click: () => showPanel('tambah'), enabled: !!user },
    { label: 'Sapaan & agenda hari ini', click: () => greet(true), enabled: !!user },
    { label: 'Buka web Aventra Agenda (lengkap)…', click: openWeb },
    { label: 'Cek sekarang', click: () => checkDue(), enabled: !!user },
    { label: 'Uji popup', click: testPopup },
    updateMenuItem(),
    { type: 'separator' },
    { label: 'Jeda semua pengingat', type: 'checkbox', checked: !!cfg.paused, click: (m) => { cfg.paused = m.checked; saveCfg(); updateTray(); if (!cfg.paused) checkDue(); } },
    { label: 'Jalankan saat Windows menyala', type: 'checkbox', checked: !!cfg.autostart, click: (m) => { cfg.autostart = m.checked; saveCfg(); applyAutostart(); } },
    { label: user ? 'Ganti akun…' : 'Login…', click: openLogin },
    { type: 'separator' },
    { label: 'Keluar dari Aventra Agenda', click: () => { app.isQuitting = true; app.quit(); } },
  ]));
}
function updateMenuItem() {
  const u = Updater.info();
  if (u.status === 'ready') return { label: `⬆ Pasang pembaruan v${u.latest} sekarang`, click: () => Updater.install() };
  if (u.status === 'downloading') return { label: `Mengunduh pembaruan v${u.latest || ''}…`, enabled: false };
  if (u.status === 'installing') return { label: 'Memasang pembaruan…', enabled: false };
  return { label: `Cek pembaruan (v${u.current})`, click: () => Updater.check({ manual: true }).then(updateNote) };
}
function updateNote(u) {
  if (!Notification.isSupported()) return;
  const t = u.status === 'uptodate' ? ['Aventra Agenda sudah versi terbaru', 'Versi ' + u.current]
    : u.status === 'ready' ? ['Pembaruan siap dipasang', `v${u.latest} akan dipasang saat aplikasi dibuka lagi, atau pilih "Pasang pembaruan" di menu.`]
    : u.status === 'error' ? ['Gagal mengecek pembaruan', u.error || ''] : null;
  if (t) new Notification({ title: t[0], body: t[1], icon: asset('icon.png'), silent: true }).show();
}
function createTray() {
  tray = new Tray(trayIcon());
  tray.on('click', () => {
    if (!user) return openLogin();
    if (panelWin && panelWin.isVisible()) return hidePanel();
    if (Date.now() - panelHiddenAt < 300) return; // klik ikon yang baru saja menutup panel
    showPanel();
  });
  updateTray();
}

/* ---------------- jendela ---------------- */
function baseWin(opts) {
  return new BrowserWindow({
    show: false, autoHideMenuBar: true, icon: asset('icon.png'), backgroundColor: '#F4F5F9',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    ...opts,
  });
}
function openLogin() {
  if (loginWin) { loginWin.show(); loginWin.focus(); return; }
  loginWin = new BrowserWindow({
    width: 860, height: 560, resizable: false, maximizable: false, frame: false, transparent: true, show: false,
    title: 'Aventra Agenda — Masuk', icon: asset('icon.png'), center: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  loginWin.loadFile(win('login.html'));
  loginWin.once('ready-to-show', () => loginWin.show());
  loginWin.on('closed', () => { loginWin = null; });
}

/* ---------------- panel samping kanan (penuh atas-bawah) ---------------- */
const PANEL_W = 400;
function panelBounds() {
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const wa = d.workArea;
  return { x: wa.x + wa.width - PANEL_W, y: wa.y, width: PANEL_W, height: wa.height };
}
function ensurePanel() {
  if (panelWin && !panelWin.isDestroyed()) return panelWin;
  panelWin = new BrowserWindow({
    ...panelBounds(), frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    skipTaskbar: true, alwaysOnTop: true, show: false, transparent: true, hasShadow: false,
    title: 'Pengingat saya', icon: asset('icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  panelWin.loadFile(win('panel.html'));
  panelWin.on('blur', () => { if (!panelWin.webContents.isDevToolsOpened()) hidePanel(); });
  panelWin.on('closed', () => { panelWin = null; });
  return panelWin;
}
function showPanel(view) {
  if (!user) return openLogin();
  const w = ensurePanel();
  w.setBounds(panelBounds());
  const go = () => { w.webContents.send('panel:open', { view: view || null }); w.show(); w.focus(); };
  if (w.webContents.isLoading()) w.webContents.once('did-finish-load', go); else go();
}
function hidePanel() {
  if (!panelWin || !panelWin.isVisible()) return;
  panelHiddenAt = Date.now();
  panelWin.webContents.send('panel:closing');
  setTimeout(() => { if (panelWin) panelWin.hide(); }, 160);
}
ipcMain.handle('panel:hide', () => hidePanel());
ipcMain.handle('login:close', () => { if (loginWin) loginWin.close(); });
ipcMain.handle('login:min', () => { if (loginWin) loginWin.minimize(); });
function storageKey() { try { return 'sb-' + new URL(cfg.supabaseUrl).hostname.split('.')[0] + '-auth-token'; } catch (_) { return ''; } }
function openWeb() {
  if (webWin) { if (webWin.isMinimized()) webWin.restore(); webWin.show(); webWin.focus(); return; }
  webWin = new BrowserWindow({ width: 1280, height: 860, minWidth: 900, minHeight: 600, show: false, title: 'Aventra Agenda', autoHideMenuBar: true,
    icon: asset('icon.png'), backgroundColor: '#F4F5F9',
    webPreferences: { partition: 'persist:agenda', preload: path.join(__dirname, 'webpreload.js'), contextIsolation: true, sandbox: false,
      additionalArguments: ['--agenda-key=' + encodeURIComponent(storageKey()), '--agenda-email=' + encodeURIComponent(email())] } });
  webWin.loadURL(cfg.agendaUrl);
  webWin.once('ready-to-show', () => { webWin.maximize(); webWin.show(); });
  webWin.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  webWin.on('closed', () => { webWin = null; checkDue(); });
}
// sesi login TERPISAH untuk jendela web (tidak berbagi token dengan aplikasi tray, supaya tidak saling mengeluarkan)
ipcMain.handle('web:getSession', async () => {
  try {
    if (!cfg.pwEnc || cfg.pwEmail !== email() || !safeStorage.isEncryptionAvailable()) return null;
    const pw = safeStorage.decryptString(Buffer.from(cfg.pwEnc, 'base64'));
    const c = createClient(cfg.supabaseUrl, cfg.anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data, error } = await c.auth.signInWithPassword({ email: email(), password: pw });
    return error ? null : data.session;
  } catch (_) { return null; }
});
function rememberPassword(mail, pw) {
  try {
    if (!safeStorage.isEncryptionAvailable()) return;
    cfg.pwEnc = safeStorage.encryptString(pw).toString('base64'); cfg.pwEmail = String(mail).toLowerCase(); saveCfg();
  } catch (_) {}
}
async function forgetWebLogin() {
  delete cfg.pwEnc; delete cfg.pwEmail; saveCfg();
  if (webWin) webWin.close();
  try { await session.fromPartition('persist:agenda').clearStorageData({ storages: ['localstorage', 'indexdb', 'serviceworkers'] }); } catch (_) {}
}

/* ---------------- sapaan saat komputer dinyalakan ---------------- */
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function salamOf(d) {
  const h = d.getHours();
  if (h >= 4 && h < 11) return { key: 'pagi', text: 'Selamat pagi' };
  if (h >= 11 && h < 15) return { key: 'siang', text: 'Selamat siang' };
  if (h >= 15 && h < 18) return { key: 'sore', text: 'Selamat sore' };
  return { key: 'malam', text: 'Selamat malam' };
}
const ymdOf = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function occurrences(r, from, to, max) {
  const out = []; let t = from;
  for (let i = 0; i < (max || 60); i++) { const n = Sched.computeNext(r, t); if (!n || n > to) break; out.push(n); t = n; }
  return out;
}
async function buildGreeting() {
  for (let i = 0; i < 24; i++) { try { await fetchAll(); break; } catch (e) { if (i === 0) log('sapaan: menunggu jaringan…', e.message || String(e)); await new Promise((ok) => setTimeout(ok, 5000)); } }
  const now = new Date();
  const sod = new Date(now); sod.setHours(0, 0, 0, 0);
  const eod = new Date(now); eod.setHours(23, 59, 59, 999);
  const eom = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  const mine = reminders.filter(forMe);
  const orgName = (id) => (orgs.find((o) => o.org_id === id) || {}).nama || '';
  const base = (r) => { const f = Sched.friendly(r); return { title: f.what, kind: f.list, kategori: r.kategori, target: [f.typ !== f.list ? f.typ : '', f.untuk ? 'untuk ' + f.untuk : ''].filter(Boolean).join(' · '), lokasi: r.lokasi || '', auto: r.source === 'auto', org: orgs.length > 1 ? orgName(r.org_id) : '' }; };
  const today = [], month = [];
  for (const r of mine) {
    if (!r.active && r.kind !== 'once') continue;
    const occ = occurrences(r, new Date(sod.getTime() - 1), eod, 40);
    if (occ.length) {
      const next = occ.find((t) => t >= now);
      today.push({ ...base(r), at: (next || occ[occ.length - 1]).toISOString(), count: occ.length, done: !next });
    }
    if (!r.active || r.kind === 'interval' || r.kind === 'daily') continue; // yang berulang tiap jam/hari cukup di "Hari ini"
    const later = occurrences(r, eod, eom, 200);
    if (later.length) month.push({ ...base(r), at: later[0].toISOString(), count: later.length });
  }
  today.sort((a, b) => (a.done - b.done) || (new Date(a.at) - new Date(b.at)));
  month.sort((a, b) => new Date(a.at) - new Date(b.at));
  // tenggat bulan ini (belum selesai): program divisi sendiri / PIC saya, goals & langkah kerja yang PIC-nya saya
  const deadlines = [];
  for (const o of orgs) {
    try {
      const { data } = await sb.from('ag_rows').select('tbl,data').eq('org_id', o.org_id).in('tbl', ['program', 'goals', 'steps']);
      const divs = o.divisi || [];
      (data || []).forEach(({ tbl, data: d }) => {
        const t = d?.Tenggat?.v, div = d?.Divisi?.d || '', st = d?.Status?.d || 'Belum mulai', pic = d?.PIC?.v || '';
        if (!t || st === 'Selesai') return;
        const mine = picMatch(o, pic) || (tbl === 'program' && (divs.length ? divs.includes(div) : o.role === 'admin'));
        if (!mine) return;
        if (t < ymdOf(now) || t > ymdOf(eom)) return;
        const name = tbl === 'program' ? d?.Program?.d : tbl === 'goals' ? 'Goal: ' + (d?.['Goals 2027']?.d || '') : 'Langkah: ' + (d?.Langkah?.d || '');
        const sub = tbl === 'program' ? div : tbl === 'goals' ? 'Goals 2027' : 'Goal ' + (d?.Goal?.d || '');
        deadlines.push({ program: name || '', divisi: [sub, pic && 'PIC ' + pic].filter(Boolean).join(' · '), tenggat: t, status: st, progres: Number(d?.['Progres (%)']?.v) || 0 });
      });
    } catch (_) {}
  }
  deadlines.sort((a, b) => a.tenggat.localeCompare(b.tenggat));
  const o = orgs[0] || {};
  const nama = o.member_nama || email().split('@')[0];
  const jabatan = o.member_jabatan || (o.role === 'admin' && !(o.divisi || []).length ? 'Admin' : (o.divisi || []).join(' · '));
  return { salam: salamOf(now), nama, jabatan, org: o.nama || '', now: now.toISOString(), bulan: BLN[now.getMonth()],
    today, month, deadlines: deadlines.slice(0, 8), deadlineMore: Math.max(0, deadlines.length - 8) };
}
let greeting = false;
async function greet(manual) {
  if (!user || greeting) return;
  if (greetWin) { greetWin.show(); greetWin.focus(); return; }
  greeting = true;
  try {
    const data = await buildGreeting();
    cfg.lastGreet = ymdOf(new Date()); saveCfg();
    log('sapaan tampil', { manual: !!manual, hariIni: data.today.length, bulanIni: data.month.length, tenggat: data.deadlines.length });
    greetWin = new BrowserWindow({
      width: 560, height: 680, frame: false, transparent: true, resizable: false, maximizable: false, show: false, center: true,
      alwaysOnTop: !manual, skipTaskbar: false, title: 'Aventra Agenda — ' + data.salam.text, icon: asset('icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
    });
    greetWin.loadFile(win('greet.html'));
    greetWin.webContents.once('did-finish-load', () => { greetWin.webContents.send('greet:data', data); greetWin.show(); if (!manual) setTimeout(() => greetWin && greetWin.setAlwaysOnTop(false), 4000); });
    greetWin.on('closed', () => { greetWin = null; });
  } finally { greeting = false; }
}
ipcMain.handle('greet:close', () => { if (greetWin) greetWin.close(); });
ipcMain.handle('greet:panel', () => { if (greetWin) greetWin.close(); showPanel(); });
function greetIfNewDay() { if (user && cfg.lastGreet !== ymdOf(new Date())) setTimeout(() => greet(false), 3000); }
// pulihkan login tersimpan; saat komputer baru menyala internet sering belum siap, jadi dicoba ulang dulu
async function restoreSession() {
  const hasSaved = (() => { try { return Object.keys(readJson(sessFile(), {})).length > 0; } catch (_) { return false; } })();
  for (let i = 0; i < 18; i++) {
    if (!cfg.supabaseUrl || !cfg.anonKey) await syncRemoteConfig();
    if (cfg.supabaseUrl && cfg.anonKey) {
      try { if (!sb) makeClient(); const { data } = await sb.auth.getSession(); user = data.session?.user || null; } catch (e) { user = null; }
    }
    if (user || !hasSaved) break;
    if (i === 0) log('login tersimpan belum bisa dipulihkan (jaringan belum siap?), mencoba lagi…');
    await new Promise((ok) => setTimeout(ok, 5000));
  }
  log(user ? 'login dipulihkan: ' + email() : 'belum login');
  return user;
}

/* ---------------- popup pojok kanan bawah ---------------- */
const POP_W = 420, POP_H = 270;
function ensurePopup() {
  if (popupWin && !popupWin.isDestroyed()) return popupWin;
  const { workArea } = screen.getPrimaryDisplay();
  popupWin = new BrowserWindow({
    width: POP_W, height: POP_H, x: workArea.x + workArea.width - POP_W - 12, y: workArea.y + workArea.height - POP_H - 12,
    frame: false, resizable: false, movable: true, minimizable: false, maximizable: false, skipTaskbar: true,
    alwaysOnTop: true, show: false, transparent: true, hasShadow: true, focusable: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  popupWin.setAlwaysOnTop(true, 'screen-saver');
  popupWin.setVisibleOnAllWorkspaces(true);
  popupWin.loadFile(win('popup.html'));
  popupWin.on('closed', () => { popupWin = null; });
  return popupWin;
}
function popupPayload() {
  if (!current) return null;
  const { r, lateMin, test } = current;
  const org = orgs.find((o) => o.org_id === r.org_id);
  const f = Sched.friendly(r);
  const meta = [f.now];
  if (orgs.length > 1 && org) meta.unshift(org.nama);
  const late = lateMin >= 5 ? 'Terlambat ' + (lateMin >= 60 ? Math.round(lateMin / 60) + ' jam' : lateMin + ' menit') + ' (PC tadi mati/tidur)' : '';
  const sid = r.sound || (org && org.org_sound) || (orgs[0] && orgs[0].org_sound) || 'bawaan';
  const note = [f.typ !== f.now ? f.typ + (f.untuk ? ' · untuk ' + f.untuk : '') : (f.untuk ? 'Untuk ' + f.untuk : ''), f.auto ? '' : (r.note || '')].filter(Boolean).join('\n');
  return { title: f.what, note, lokasi: r.lokasi || '', meta: test ? 'Uji coba' : meta.join(' · '), late, waiting: queue.length, sound: Sched.soundInfo(sid)[2],
    time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) };
}
function showNext() {
  current = queue.shift() || null;
  if (!current) { if (popupWin) popupWin.hide(); return; }
  const w = ensurePopup();
  const send = () => {
    const { workArea } = screen.getPrimaryDisplay();
    const right = panelWin && panelWin.isVisible() ? panelWin.getBounds().x - 8 : workArea.x + workArea.width - 12;
    w.setPosition(right - POP_W, workArea.y + workArea.height - POP_H - 12);
    w.webContents.send('popup:show', popupPayload()); w.showInactive(); w.moveTop();
  };
  if (w.webContents.isLoading()) w.webContents.once('did-finish-load', send); else send();
}
function enqueue(item) {
  if (queue.some((q) => q.r.id === item.r.id) || (current && current.r.id === item.r.id)) return;
  queue.push(item);
  if (!current) showNext(); else if (popupWin) popupWin.webContents.send('popup:show', popupPayload());
}
function testPopup() {
  enqueue({ r: { id: 'test', title: 'Uji popup berhasil 🎉', note: 'Begini tampilan pengingat nanti di pojok kanan bawah.', kategori: 'rapat', target: 'Semua', lokasi: 'Ruang rapat' }, lateMin: 0, test: true });
}
async function logAction(r, action, occurrence) {
  try { await sb.from('ag_reminder_logs').insert({ org_id: r.org_id, reminder_id: r.id, action, device: DEVICE, occurrence: occurrence || null }); } catch (_) {}
}
ipcMain.handle('popup:action', async (_e, { action, minutes }) => {
  const item = current;
  showNext();
  if (!item || item.test) return;
  if (action === 'done') await logAction(item.r, 'done', item.occurrence);
  if (action === 'snooze') {
    const until = new Date(Date.now() + minutes * 60000).toISOString();
    const { error } = await sb.from('ag_reminder_state').upsert({ reminder_id: item.r.id, user_id: user.id, snooze_until: until });
    if (!error) { states[item.r.id] = { ...(states[item.r.id] || {}), snooze_until: until }; await logAction(item.r, 'snoozed', item.occurrence); }
  }
});
ipcMain.handle('popup:openWeb', () => openWeb());
ipcMain.handle('popup:open', (_e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });

/* ---------------- inti: cek jadwal ---------------- */
async function fetchAll() {
  const o = await sb.rpc('ag_my_orgs');
  if (o.error) throw o.error;
  orgs = o.data || [];
  const r = await sb.from('ag_reminders').select('*').order('next_run_at', { ascending: true });
  if (r.error) throw r.error;
  reminders = r.data || [];
  const s = await sb.from('ag_reminder_state').select('reminder_id,last_seen,snooze_until');
  states = {};
  (s.data || []).forEach((x) => { states[x.reminder_id] = x; });
  if (panelWin) panelWin.webContents.send('panel:refresh');
}
let checking = false;
async function checkDue() {
  if (!sb || !user || checking) return;
  checking = true;
  try {
    await fetchAll();
    lastCheck = new Date(); lastError = null;
    if (!orgs.length) { lastError = 'Akun belum didaftarkan admin'; return; }
    if (cfg.paused) return;
    const now = new Date();
    let moved = false;
    for (const r of reminders.filter(forMe)) {
      if (r.active && r.next_run_at && new Date(r.next_run_at) <= now) {
        const nx = Sched.computeNext(r, now); // jadwal terlewat saat PC mati tidak ditumpuk
        await sb.rpc('ag_advance', { p_id: r.id, p_expected: r.next_run_at, p_next: nx ? nx.toISOString() : null });
        moved = true;
      }
    }
    if (moved) await fetchAll();
    for (const it of Sched.pickDue(reminders.filter(forMe), states, now, 12)) {
      if (queue.some((q) => q.r.id === it.r.id) || (current && current.r.id === it.r.id)) continue;
      const st = { reminder_id: it.r.id, user_id: user.id, snooze_until: null };
      if (it.occurrence) st.last_seen = it.occurrence;
      const { error } = await sb.from('ag_reminder_state').upsert(st);
      if (error) continue;
      states[it.r.id] = { ...(states[it.r.id] || {}), ...st };
      logAction(it.r, 'shown', it.occurrence);
      enqueue(it);
    }
  } catch (e) {
    lastError = 'Gagal cek: ' + (e.message || e);
  } finally { checking = false; updateTray(); }
}
function startLoop() { clearInterval(loopTimer); loopTimer = setInterval(checkDue, CHECK_MS); checkDue(); }

/* ---------------- IPC: login & daftar ---------------- */
ipcMain.handle('login:get', () => ({ agendaUrl: cfg.agendaUrl, email: user?.email || '', loggedIn: !!user }));
ipcMain.handle('login:submit', async (_e, f) => {
  try {
    if (f.agendaUrl && f.agendaUrl.trim()) { cfg.agendaUrl = f.agendaUrl.trim().replace(/\/?$/, '/'); saveCfg(); }
    const c = await syncRemoteConfig();
    if (!cfg.supabaseUrl || !cfg.anonKey) return { ok: false, msg: c.msg || 'Pengaturan database belum tersedia.' };
    if (!f.email || !f.password) return { ok: false, msg: 'Isi email & password.' };
    try { fs.unlinkSync(sessFile()); } catch (_) {}
    makeClient();
    const { data, error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (error) return { ok: false, msg: /invalid/i.test(error.message) ? 'Email atau password salah. Belum punya password? Buat dulu di web Aventra Agenda.' : error.message };
    user = data.user;
    rememberPassword(user.email, f.password);
    const o = await sb.rpc('ag_my_orgs');
    if (!o.error && !(o.data || []).length) { await sb.auth.signOut({ scope: 'local' }); user = null; return { ok: false, msg: 'Akun ini belum didaftarkan admin di menu Anggota.' }; }
    startLoop(); updateTray();
    const o2 = (o.data || [])[0];
    log('login', user.email);
    setTimeout(() => { if (loginWin) loginWin.close(); greet(true); }, 1400);
    return { ok: true, nama: (o2 && o2.member_nama) || user.email };
  } catch (e) { return { ok: false, msg: 'Error: ' + (e.message || e) }; }
});
ipcMain.handle('login:logout', async () => {
  try { await sb?.auth.signOut({ scope: 'local' }); } catch (_) {}
  try { fs.unlinkSync(sessFile()); } catch (_) {}
  await forgetWebLogin();
  user = null; reminders = []; orgs = []; clearInterval(loopTimer); updateTray();
  if (panelWin) panelWin.hide();
  openLogin();
  return true;
});
/* ---------------- IPC: panel pengingat ---------------- */
const canManage = (r) => { if (r.source === 'auto') return false; const o = orgs.find((x) => x.org_id === r.org_id); return !!o && (o.role === 'admin' || r.created_by === email()); };
ipcMain.handle('panel:data', async () => {
  try { await fetchAll(); } catch (e) { return { ok: false, msg: e.message || String(e) }; }
  return {
    ok: true,
    me: { email: email(), orgs: orgs.map((o) => ({ org_id: o.org_id, nama: o.nama, role: o.role, divisi: o.divisi || [], org_divisi: o.org_divisi || [], member_nama: o.member_nama, member_jabatan: o.member_jabatan || '', org_sound: o.org_sound || 'bawaan' })) },
    device: DEVICE, version: APP_VER, update: Updater.info(), agendaUrl: cfg.agendaUrl, paused: !!cfg.paused,
    reminders: reminders.filter((r) => forMe(r) || r.created_by === email()).map((r) => ({ ...r, can_manage: canManage(r), tgt: tgtLabel(r) })),
    states,
  };
});
ipcMain.handle('panel:programs', async (_e, orgId) => {
  const { data, error } = await sb.from('ag_rows').select('id,data').eq('org_id', orgId).eq('tbl', 'program').order('sort');
  if (error) return [];
  return (data || []).map((x) => ({ id: x.id, divisi: x.data?.Divisi?.d || '', program: x.data?.Program?.d || '', tenggat: x.data?.Tenggat?.v || '' }));
});
const REM_FIELDS = ['org_id', 'title', 'note', 'kategori', 'target', 'lokasi', 'row_id', 'sound', 'kind', 'once_at', 'interval_minutes', 'window_start', 'window_end', 'times', 'weekdays', 'month_days', 'end_date', 'start_at', 'targets'];
ipcMain.handle('rem:save', async (_e, { id, data }) => {
  try {
    const o = {};
    REM_FIELDS.forEach((k) => { if (k in data) o[k] = data[k] === '' ? null : data[k]; });
    if (!o.title) return { ok: false, msg: 'Isi judul pengingat.' };
    const nx = Sched.computeNext(o, new Date());
    if (!nx) return { ok: false, msg: 'Waktunya sudah lewat — pilih waktu lain.' };
    o.next_run_at = nx.toISOString(); o.active = true;
    const res = id ? await sb.from('ag_reminders').update(o).eq('id', id) : await sb.from('ag_reminders').insert(o);
    if (res.error) return { ok: false, msg: res.error.message };
    await fetchAll(); updateTray();
    return { ok: true, next: o.next_run_at };
  } catch (e) { return { ok: false, msg: e.message || String(e) }; }
});
ipcMain.handle('rem:toggle', async (_e, id) => {
  const r = reminders.find((x) => x.id === id); if (!r) return { ok: false, msg: 'Pengingat tidak ditemukan.' };
  const upd = { active: !r.active };
  if (!r.active) {
    const base = r.kind === 'interval' ? { ...r, start_at: new Date().toISOString() } : r;
    const nx = Sched.computeNext(base, new Date());
    if (!nx) return { ok: false, msg: 'Jadwalnya sudah lewat — ubah dulu waktunya.' };
    upd.next_run_at = nx.toISOString(); if (r.kind === 'interval') upd.start_at = base.start_at;
  }
  const res = await sb.from('ag_reminders').update(upd).eq('id', id);
  if (res.error) return { ok: false, msg: res.error.message };
  await fetchAll(); updateTray(); return { ok: true, active: upd.active };
});
ipcMain.handle('rem:delete', async (_e, id) => {
  const res = await sb.from('ag_reminders').delete().eq('id', id);
  if (res.error) return { ok: false, msg: res.error.message };
  await fetchAll(); updateTray(); return { ok: true };
});
ipcMain.handle('update:info', () => Updater.info());
ipcMain.handle('update:check', () => Updater.check({ manual: true }));
ipcMain.handle('update:install', () => Updater.install());
ipcMain.handle('app:openWeb', () => { hidePanel(); openWeb(); });
ipcMain.handle('app:testPopup', () => testPopup());
ipcMain.handle('app:pause', (_e, on) => { cfg.paused = !!on; saveCfg(); updateTray(); if (!cfg.paused) checkDue(); return cfg.paused; });
ipcMain.handle('app:switchAccount', () => { hidePanel(); openLogin(); });

/* ---------------- start ---------------- */
app.whenReady().then(async () => {
  // pembaruan yang sudah terunduh dipasang saat aplikasi dibuka (mis. saat Windows menyala)
  if (await Updater.installPendingOnStart()) { log('memasang pembaruan saat mulai, aplikasi dibuka ulang oleh installer'); return; }
  loadCfg();
  const args = process.argv.slice(1);
  const boot = args.includes('--hidden'), updated = args.includes('--updated');
  log('aplikasi mulai v' + APP_VER, { argumen: args.filter((a) => a.startsWith('--')), uptimeMenit: Math.round(os.uptime() / 60), sapaanTerakhir: cfg.lastGreet || '-' });
  applyAutostart();
  createTray();
  await syncRemoteConfig();
  await restoreSession();
  updateTray();
  if (user) startLoop(); else openLogin();
  // sapaan: saat Windows menyala (juga bila sekalian memasang update), atau pertama kali aplikasi jalan hari ini
  const today = ymdOf(new Date());
  const sudah = cfg.lastGreet === today;
  if (user && ((boot && !(updated && sudah)) || !sudah)) setTimeout(() => greet(false), 4000);
  else log('sapaan dilewati', { boot, updated, sudahHariIni: sudah, login: !!user });
  if (user && !boot && app.isPackaged && sudah) showPanel();
  ensurePopup();
  if (process.argv.includes('--updated')) {
    Updater.cleanup();
    if (Notification.isSupported()) new Notification({ title: 'Aventra Agenda diperbarui', body: 'Sekarang versi ' + APP_VER + '. Klik ikon di pojok kanan bawah untuk membuka pengingat.', icon: asset('icon.png') }).show();
  }
  Updater.start(() => { updateTray(); if (panelWin) panelWin.webContents.send('update:status', Updater.info()); });
  powerMonitor.on('resume', () => { setTimeout(checkDue, 5000); greetIfNewDay(); });
  powerMonitor.on('unlock-screen', () => { checkDue(); greetIfNewDay(); });
});
app.on('second-instance', () => (user ? showPanel() : openLogin()));
app.on('window-all-closed', () => { /* tetap jalan di tray */ });
