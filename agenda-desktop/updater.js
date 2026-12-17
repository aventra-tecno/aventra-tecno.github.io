// Aventra Agenda Desktop · update otomatis
// 1) baca latest.json di Release GitHub "agenda-desktop"
// 2) unduh installer baru diam-diam ke folder sementara + cek sha256
// 3) pasang otomatis saat aplikasi dinyalakan berikutnya, atau langsung lewat tombol "Pasang sekarang"
const { app } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');

const FEED = process.env.AGENDA_UPDATE_FEED || 'https://github.com/aventra-tecno/aventra-tecno.github.io/releases/download/agenda-desktop/';
const CHECK_EVERY = 6 * 3600 * 1000;
const CURRENT = require('./package.json').version;

const state = { status: 'idle', latest: null, file: null, error: null, checkedAt: null, onChange: () => {} };
const pendingFile = () => path.join(app.getPath('userData'), 'update-pending.json');

function newer(a, b) { // a > b ?
  const pa = String(a).split('.').map((x) => parseInt(x, 10) || 0), pb = String(b).split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}
function set(patch) { Object.assign(state, patch); try { state.onChange(info()); } catch (_) {} }
function info() { return { status: state.status, current: CURRENT, latest: state.latest && state.latest.version, notes: state.latest && state.latest.notes, error: state.error, checkedAt: state.checkedAt }; }

async function sha256(file) {
  const h = crypto.createHash('sha256');
  await pipeline(fs.createReadStream(file), h);
  return h.digest('hex');
}

async function check({ manual } = {}) {
  if (!app.isPackaged && !process.env.AGENDA_UPDATE_FEED) { set({ status: 'dev', checkedAt: new Date() }); return info(); }
  if (['downloading', 'installing'].includes(state.status)) return info();
  try {
    set({ status: 'checking', error: null });
    const r = await fetch(FEED + 'latest.json?t=' + Date.now(), { cache: 'no-store', redirect: 'follow' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const m = await r.json();
    state.checkedAt = new Date();
    if (!m.version || !newer(m.version, CURRENT)) { set({ status: 'uptodate', latest: m }); return info(); }
    set({ latest: m });
    // sudah terunduh sebelumnya?
    const p = readPending();
    if (p && p.version === m.version && fs.existsSync(p.file) && (await sha256(p.file)) === m.sha256) { set({ status: 'ready', file: p.file }); return info(); }
    await download(m);
    return info();
  } catch (e) {
    set({ status: 'error', error: (manual ? '' : '') + (e.message || String(e)) });
    return info();
  }
}

async function download(m) {
  set({ status: 'downloading' });
  const file = path.join(os.tmpdir(), `AventraAgenda-Update-${m.version}.exe`);
  const url = /^https?:/.test(m.url) ? m.url : FEED + (m.file || 'Aventra-Agenda-Setup.exe');
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok || !r.body) throw new Error('Unduh gagal: HTTP ' + r.status);
  const tmp = file + '.part';
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tmp));
  const st = fs.statSync(tmp);
  if (m.size && st.size !== m.size) { fs.rmSync(tmp, { force: true }); throw new Error('Ukuran file pembaruan tidak cocok.'); }
  const hash = await sha256(tmp);
  if (m.sha256 && hash !== m.sha256) { fs.rmSync(tmp, { force: true }); throw new Error('File pembaruan rusak (sha256 tidak cocok).'); }
  fs.renameSync(tmp, file);
  fs.writeFileSync(pendingFile(), JSON.stringify({ version: m.version, file, sha256: hash }));
  set({ status: 'ready', file });
}

function readPending() { try { return JSON.parse(fs.readFileSync(pendingFile(), 'utf8')); } catch (_) { return null; } }

// jalankan installer diam-diam (/S), lalu aplikasi menutup diri; installer membuka lagi aplikasinya
function install() {
  const p = readPending();
  const file = state.file || (p && p.file);
  if (!file || !fs.existsSync(file)) return false;
  set({ status: 'installing' });
  const child = spawn(file, ['/S'], { detached: true, stdio: 'ignore', windowsHide: true });
  child.unref();
  setTimeout(() => { app.isQuitting = true; app.exit(0); }, 400);
  return true;
}

// dipanggil saat aplikasi mulai: kalau ada pembaruan yang sudah siap & lebih baru, pasang sekarang
async function installPendingOnStart() {
  if (!app.isPackaged) return false;
  const p = readPending();
  if (!p) return false;
  if (!newer(p.version, CURRENT) || !fs.existsSync(p.file)) { cleanup(); return false; }
  try { if ((await sha256(p.file)) !== p.sha256) { cleanup(); return false; } } catch (_) { return false; }
  state.file = p.file;
  return install();
}
function cleanup() {
  const p = readPending();
  try { if (p && p.file) fs.rmSync(p.file, { force: true }); } catch (_) {}
  try { fs.rmSync(pendingFile(), { force: true }); } catch (_) {}
}

function start(onChange) {
  state.onChange = onChange || (() => {});
  setTimeout(() => check(), 20 * 1000);
  setInterval(() => check(), CHECK_EVERY);
}

module.exports = { start, check, install, installPendingOnStart, cleanup, info, newer };
