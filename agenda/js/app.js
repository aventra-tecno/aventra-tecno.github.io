/* Aventra Agenda · inti aplikasi: koneksi Supabase, login, organisasi, simpan data, menu */
var CFG = null, SB = null, SESSION = null, ORGS = [], ORG = null, ME = null, USER = null;
var D = null, TAB = 'pengingat', F = { div: 'Semua', goal: 'Semua', p26div: 'Semua', jdiv: 'Semua' };
var APP_VERSION = '1.8.0';
var KEU = false; // akun ini punya akses Aventra Keuangan (/keuangan/)
var TABLE_KEYS = ['program', 'goals', 'kpi', 'p26', 'renstra', 'renja', 'kpiDiv', 'steps', 'effJob', 'effBlock', 'effAns'];

var ICON = {
  ringkasan: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  pengingat: 'M12 22a2 2 0 002-2h-4a2 2 0 002 2zm6-6V11c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 00-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1l-2-2z',
  jadwal: 'M7 2v2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2h-2V2h-2v2H9V2H7zm12 18H5V9h14v11zM7 11h5v5H7z',
  program: 'M4 5h16v2H4zm0 6h16v2H4zm0 6h10v2H4z',
  p26: 'M12 4V1L8 5l4 4V6a6 6 0 11-6 6H4a8 8 0 108-8z',
  renstra: 'M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z',
  goals: 'M12 2a10 10 0 100 20 10 10 0 000-20zm0 4a6 6 0 110 12 6 6 0 010-12zm0 4a2 2 0 100 4 2 2 0 000-4z',
  kpi: 'M3 17l6-6 4 4 8-8v4h2V3h-8v2h4l-6 6-4-4-8 8z',
  anggota: 'M16 11a3 3 0 100-6 3 3 0 000 6zm-8 0a3 3 0 100-6 3 3 0 000 6zm0 2c-2.7 0-8 1.3-8 4v3h16v-3c0-2.7-5.3-4-8-4zm8 0c-.3 0-.7 0-1.1.1 1.3.9 2.1 2.2 2.1 3.9v3h7v-3c0-2.7-5.3-4-8-4z'
};
var ALL_TABS = [['ringkasan', 'Ringkasan', 'raker'], ['pengingat', 'Pengingat'], ['jadwal', 'Jadwal 2027', 'raker'], ['p26', 'Program 2026', 'raker'],
  ['program', 'Program 2027', 'raker'], ['renstra', 'Renstra & Renja', 'raker'], ['goals', 'Goals 2027', 'raker'], ['kpi', 'KPI Office', 'raker'], ['buatorder', 'Buat Order', 'order'], ['ordermanual', 'Order Manual', 'order'], ['anggota', 'Anggota', 'admin']];
ICON.buatorder = 'M12 2a10 10 0 100 20 10 10 0 000-20zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z';
ICON.ordermanual = 'M6 2h12a2 2 0 012 2v16a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2zm2 5v2h8V7H8zm0 4v2h8v-2H8zm0 4v2h5v-2H8z';
ICON.keuangan = 'M4 20h16v-2H4v2zm1-4h3v-5H5v5zm5 0h3V6h-3v10zm5 0h3V3h-3v13z';
var TABS = ALL_TABS;
var SUB = {
  ringkasan: 'Gambaran progres seluruh program, goals, dan keputusan Raker. Semua angka dihitung langsung dari database.',
  pengingat: 'Pengingat rapat, program kerja, dan lainnya. Bisa untuk semua orang atau divisi tertentu, dan muncul sebagai popup di HP dan komputer.',
  jadwal: 'Jadwal Januari–Desember 2027 dari program yang disetujui, sasaran Renstra, dan Renja. Ubah bulan dan tenggat di tab Program 2027.',
  program: 'Perbarui status, progres, jadwal, tenggat, dan label goals setiap program. Semua tersimpan otomatis.',
  p26: 'Putuskan program 2026 mana yang dilanjutkan, lalu masukkan langsung ke Program 2027.',
  renstra: 'Renstra = rencana 1 tahun. Renja = rencana jangka panjang. Isi target yang disepakati dan tambahkan program atau sasaran baru.',
  goals: 'Enam goals perusahaan 2027: detail, teknis, PIC, waktu, langkah kerja, dan program pendukung setiap goal.',
  kpi: 'Persentase capaian KPI setiap jabatan. Skor = bobot × capaian; minimal 80% untuk insentif penuh. Semua orang bisa melihat capaian setiap divisi; kolom isian hanya untuk KPI jabatan Anda sendiri.',
  buatorder: 'Catat order di luar aplikasi. Setelah disimpan, finance mengecek bukti bayarnya.',
  ordermanual: 'Order yang dicatat admin 60 hari terakhir dan hasil cek finance.',
  anggota: 'Akun per divisi, peran admin, dan riwayat perubahan data.'
};
var STATUS = [['Belum mulai', 's-wait'], ['Berjalan', 's-run'], ['Selesai', 's-ok'], ['Tertunda', 's-bad']];
var SCLS = { 'Belum mulai': 's-wait', 'Berjalan': 's-run', 'Selesai': 's-ok', 'Tertunda': 's-bad' };
var LANJUT = [['Lanjut', 's-ok'], ['Lanjut dengan revisi', 's-run'], ['Tidak', 's-bad']];
var GOALS = ['Identitas Branding', 'Profit +5%', 'Libur CS', 'Kenaikan gaji', 'Efisiensi kerja', 'KPI divisi ≥80%'];
var NONE = 'Tidak mendukung goals';
var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
// pemilik baris per tabel (sama dengan aturan di database), untuk peringatan cepat sebelum menyimpan
var OWNER = { program: 'Divisi', p26: 'Divisi', kpiDiv: 'Divisi', effJob: 'Divisi', effBlock: 'Divisi', effAns: 'Divisi' };
var ADMIN_ONLY = { renstra: true, renja: true, p26: true };

/* ---------- util ---------- */
function el(tag, attrs, kids) {
  var e = document.createElement(tag);
  if (attrs) for (var k in attrs) {
    if (attrs[k] === null || attrs[k] === undefined) continue;
    if (k === 'text') e.textContent = attrs[k];
    else if (k === 'class') e.className = attrs[k];
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
    else e.setAttribute(k, attrs[k]);
  }
  (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
function svg(path, size) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'currentColor'); if (size) { s.setAttribute('width', size); s.setAttribute('height', size); } var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', path); s.appendChild(p); return s; }
function v(r, h) { return r[h] ? r[h].v : ''; }
function d(r, h) { return r[h] ? r[h].d : ''; }
function setv(r, h, val, disp) { r[h] = { v: val, d: disp != null ? disp : String(val) }; }
function num(x) { return Number(x) || 0; }
function goalsOf(r) { var s = String(v(r, 'Goals didukung') || '').trim(); return s ? s.split(',').map(function (x) { return x.trim(); }).filter(Boolean) : []; }
function toast(msg, err) { var t = document.getElementById('toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(function () { t.className = ''; }, err ? 3200 : 1700); }
function fmtDate(s) { if (!s) return ''; var p = String(s).split('-'); if (p.length < 3) return s; return Number(p[2]) + ' ' + BULAN[Number(p[1]) - 1] + ' ' + p[0]; }
function isAdmin() { return !!(ME && ME.role === 'admin'); }
function myDivisi() { return (ME && ME.divisi) || []; }
function canEdit(key, r) {
  if (isAdmin()) return true;
  if (ADMIN_ONLY[key]) return false;
  if (key === 'kpi') return picMatch(v(r, 'Jabatan'));
  if (key === 'goals') return picMatch(v(r, 'PIC'));
  if (key === 'steps') return picMatch(v(r, 'PIC')) || (D.goals || []).some(function (g) { return goalKey(d(g, 'Goals 2027')) === d(r, 'Goal') && picMatch(v(g, 'PIC')); });
  var owner = OWNER[key] ? d(r, OWNER[key]) : '';
  return !owner || myDivisi().indexOf(owner) >= 0;
}
function lockMsg(key, r) {
  if (key === 'p26') return 'Program 2026 sudah keputusan raker. Hanya admin yang bisa mengubah.';
  if (ADMIN_ONLY[key]) return 'Hanya admin yang bisa mengisi bagian ini.';
  if (key === 'kpi') return 'KPI ini milik jabatan ' + (d(r, 'Jabatan') || '-') + '. Hanya jabatan tersebut atau admin yang bisa mengisi.';
  if (key === 'goals') return 'Hanya PIC goal ini (' + (d(r, 'PIC') || 'belum ditentukan') + ') atau admin yang bisa mengisi.';
  if (key === 'steps') return 'Hanya PIC langkah, PIC goal, atau admin yang bisa mengisi.';
  return 'Hanya divisi ' + (OWNER[key] ? d(r, OWNER[key]) : '-') + ' atau admin yang bisa mengisi.';
}
// kunci semua isian di dalam node bila yang login tidak berhak (tombol bertanda .keep tetap aktif)
function lockIf(node, ok, msg) {
  if (ok || !node) return node;
  node.classList.add('locked');
  node.querySelectorAll('input,select,textarea,button').forEach(function (x) { if (!x.closest('.keep')) x.disabled = true; });
  node.appendChild(el('div', { class: 'lockinfo', text: '🔒 ' + msg }));
  return node;
}
function pendingStatus() { return (D && D.program || []).filter(function (r) { var u = r['Usulan status']; return u && u.v; }); }
function canDiv(dv) { return isAdmin() || myDivisi().indexOf(dv) >= 0; }
function errMsg(e) { return (e && (e.message || e.error_description)) || String(e); }

/* ---------- PIC: dipilih dari jabatan anggota ---------- */
var PIC_LIST = [];
function picParts(pic) { return String(pic || '').toLowerCase().split(/\s*(?:,|\/|&|\+|;|\s+dan\s+)\s*/).map(function (x) { return x.trim(); }).filter(Boolean); }
function picMatch(pic) {
  if (!ME) return false;
  var jab = String(ME.jabatan || '').toLowerCase().trim(), nm = String(ME.nama || '').toLowerCase().trim();
  return picParts(pic).some(function (x) { return (jab && x === jab) || (nm && (x === nm || x.indexOf(nm + ' ') === 0 || nm.indexOf(x + ' ') === 0)); });
}
function picOptions(current) {
  var opts = [['', '— pilih jabatan PIC —']], seen = {};
  PIC_LIST.slice().sort(function (a, b) { return String(a.jabatan || a.nama || '').localeCompare(String(b.jabatan || b.nama || '')); }).forEach(function (m) {
    var val = (m.jabatan || '').trim() || (m.nama || '').trim();
    if (!val || seen[val.toLowerCase()]) return; seen[val.toLowerCase()] = 1;
    opts.push([val, m.jabatan ? m.jabatan + (m.nama ? ' — ' + m.nama : '') : m.nama + ' (belum ada jabatan)']);
  });
  if (current && !seen[String(current).toLowerCase()]) opts.push([current, current + ' (nama lama)']);
  return opts;
}
function picSelect(key, r, header, label) {
  var cur = v(r, header) || '';
  var s = el('select', { class: 'picsel' });
  picOptions(cur).forEach(function (o) { var op = el('option', { value: o[0], text: o[1] }); if (o[0] === cur) op.selected = true; s.appendChild(op); });
  s.addEventListener('change', function () { setv(r, header, s.value); save(key, r, header, s.value); });
  return label ? el('div', { class: 'field' }, [el('span', { class: 'fl', text: label.toUpperCase() }), s]) : s;
}

/* ---------- simpan ke database ---------- */
function save(key, row, header, value, after) {
  if (!canEdit(key, row)) { toast(lockMsg(key, row), true); return; }
  toast('Menyimpan…');
  SB.rpc('ag_update_cell', { p_row: row._row, p_header: header, p_value: value === null || value === undefined ? '' : String(value) }).then(function (res) {
    if (res.error) { toast('Gagal menyimpan: ' + errMsg(res.error), true); return; }
    row[header] = res.data;
    toast('Tersimpan ✓');
    if (after) after(res.data);
  });
}
function add(key, data, okMsg) {
  var p = {};
  for (var k in data) if (data[k] !== undefined && data[k] !== null && data[k] !== '') p[k] = String(data[k]);
  toast('Menambahkan…');
  SB.rpc('ag_add_row', { p_org: ORG.org_id, p_tbl: key, p_data: p }).then(function (res) {
    if (res.error) { toast('Gagal: ' + errMsg(res.error), true); load(); return; }
    toast(okMsg || 'Ditambahkan ✓'); load();
  });
}

/* ---------- memuat data ---------- */
async function fetchRows() {
  var out = {}, from = 0, size = 1000;
  TABLE_KEYS.forEach(function (k) { out[k] = []; });
  for (;;) {
    var res = await SB.from('ag_rows').select('id,tbl,data').eq('org_id', ORG.org_id).order('tbl').order('sort').range(from, from + size - 1);
    if (res.error) throw res.error;
    res.data.forEach(function (r) { if (!out[r.tbl]) out[r.tbl] = []; var o = Object.assign({ _row: r.id }, r.data); out[r.tbl].push(o); });
    if (res.data.length < size) break;
    from += size;
  }
  return out;
}
function hitungTabs() {
  TABS = ALL_TABS.filter(function (t) { return (t[2] !== 'raker' || (D && (D.program.length || D.goals.length))) && (t[2] !== 'admin' || isAdmin()) && (t[2] !== 'order' || (KEUP && KEUP.admin)); });
  if (!TABS.some(function (t) { return t[0] === TAB; })) TAB = TABS[0][0];
  var tuju = location.hash.slice(1);
  if (/^(buatorder|ordermanual)$/.test(tuju) && TABS.some(function (t) { return t[0] === tuju; })) { TAB = tuju; history.replaceState(null, '', location.pathname); }
}
async function load() {
  if (!SB || !ORG) return;
  try {
    var data = await fetchRows();
    var mm = await SB.from('ag_members').select('nama,jabatan,divisi,aktif').eq('org_id', ORG.org_id);
    PIC_LIST = (mm.data || []).filter(function (m) { return m.aktif; });
    D = data; D.user = USER; D.updatedAt = new Date().toISOString();
    hitungTabs();
    document.getElementById('upd').textContent = (USER ? USER.name + ' · ' : '') + 'diperbarui ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    if (window.loadRem) await loadRem();
    render();
  } catch (e) {
    var a = document.getElementById('app'); a.innerHTML = '';
    a.appendChild(el('div', { class: 'card red', text: 'Gagal memuat: ' + errMsg(e) }));
  }
}

/* ---------- login ---------- */
var LOGIN_MODE = 'masuk';
function showLogin(msg) {
  var L = document.getElementById('login'); L.style.display = 'flex';
  setLoginMode(LOGIN_MODE);
  document.getElementById('lmsg').textContent = msg || '';
  setTimeout(function () { var f = document.getElementById('lemail'); if (f && !f.value) f.focus(); }, 50);
}
function hideLogin() { document.getElementById('login').style.display = 'none'; }
function setLoginMode(m) {
  LOGIN_MODE = m;
  var T = { masuk: ['Masuk untuk melihat program kerja dan pengingat.', 'Masuk'], daftar: ['Buat password untuk email yang sudah didaftarkan admin.', 'Buat akun'],
    lupa: ['Kami kirim link untuk membuat password baru ke email Anda.', 'Kirim link'], baru: ['Tulis password baru Anda.', 'Simpan password'] }[m];
  document.getElementById('lsub').textContent = T[0];
  document.getElementById('lbtn').textContent = T[1];
  document.getElementById('lpasswrap').style.display = m === 'lupa' ? 'none' : '';
  document.getElementById('lemailwrap').style.display = m === 'baru' ? 'none' : '';
  document.getElementById('llinks').style.display = m === 'baru' ? 'none' : '';
  document.getElementById('lpass').setAttribute('autocomplete', m === 'masuk' ? 'current-password' : 'new-password');
  document.getElementById('lmsg').textContent = '';
  document.querySelectorAll('#llinks a').forEach(function (a) { a.style.display = a.dataset.m === m ? 'none' : ''; });
}
async function doLogin(ev) {
  if (ev) ev.preventDefault();
  var btn = document.getElementById('lbtn'), msg = document.getElementById('lmsg');
  var em = document.getElementById('lemail').value.trim(), pw = document.getElementById('lpass').value;
  var label = btn.textContent;
  function done(t, ok) { btn.disabled = false; btn.textContent = label; msg.style.color = ok ? '#9FE3BE' : ''; msg.textContent = t || ''; }
  if (LOGIN_MODE !== 'baru' && !em) return done('Isi email.');
  if (LOGIN_MODE !== 'lupa' && pw.length < 6) return done('Password minimal 6 karakter.');
  btn.disabled = true; btn.textContent = 'Memeriksa…'; msg.textContent = '';
  try {
    if (LOGIN_MODE === 'masuk') {
      var r = await SB.auth.signInWithPassword({ email: em, password: pw });
      if (r.error) return done(/invalid/i.test(r.error.message) ? 'Email atau password salah.' : r.error.message);
      document.getElementById('lpass').value = '';
      done(''); await afterLogin(r.data.session);
    } else if (LOGIN_MODE === 'daftar') {
      var inv = await SB.rpc('ag_check_invite', { p_email: em });
      if (!inv.data) return done('Email ini belum didaftarkan. Minta admin menambahkan Anda di menu Anggota.');
      var s = await SB.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: location.origin + location.pathname } });
      if (s.error) return done(/registered/i.test(s.error.message) ? 'Email sudah punya akun. Silakan masuk atau pakai Lupa password.' : s.error.message);
      if (!s.data.session) return done('Cek email Anda untuk konfirmasi, lalu masuk.', true);
      done(''); await afterLogin(s.data.session);
    } else if (LOGIN_MODE === 'lupa') {
      var f = await SB.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
      if (f.error) return done(f.error.message);
      done('Link sudah dikirim. Buka email Anda.', true);
    } else if (LOGIN_MODE === 'baru') {
      var u = await SB.auth.updateUser({ password: pw });
      if (u.error) return done(u.error.message);
      document.getElementById('lpass').value = '';
      setLoginMode('masuk'); done('');
      var ss = await SB.auth.getSession(); await afterLogin(ss.data.session);
    }
  } catch (e) { done(errMsg(e)); }
}
async function doLogout() {
  if (window.stopEngine) stopEngine();
  await SB.auth.signOut();
  ORG = null; ME = null; D = null; KEU = false; KEUP = null; ORD = null; ORDERS = null; TAB = 'pengingat'; TABS = ALL_TABS.slice(1, 2); render(); showLogin('Anda sudah keluar.');
}

async function afterLogin(session) {
  SESSION = session;
  if (!session) { showLogin(); return; }
  var r = await SB.rpc('ag_my_orgs');
  if (r.error) { showLogin('Gagal memuat akun: ' + errMsg(r.error)); return; }
  ORGS = r.data || [];
  if (!ORGS.length) { await SB.auth.signOut(); showLogin('Akun ' + session.user.email + ' belum didaftarkan di organisasi mana pun. Minta admin menambahkan Anda di menu Anggota.'); return; }
  var saved = localStorage.getItem('ag_org');
  ORG = ORGS.filter(function (o) { return o.org_id === saved; })[0] || ORGS[0];
  pickOrg(ORG.org_id, true);
  hideLogin();
  cekKeuangan();
  if (window.startEngine) startEngine();
}
function pickOrg(id, silent) {
  ORG = ORGS.filter(function (o) { return o.org_id === id; })[0] || ORGS[0];
  try { localStorage.setItem('ag_org', ORG.org_id); } catch (e) {}
  ME = { email: SESSION.user.email, role: ORG.role, divisi: ORG.divisi || [], nama: ORG.member_nama, jabatan: ORG.member_jabatan, uid: SESSION.user.id };
  USER = { name: ORG.member_nama || SESSION.user.email, email: SESSION.user.email };
  document.getElementById('logoName').textContent = ORG.nama;
  document.title = ORG.nama + ' · Aventra Agenda';
  var os = document.getElementById('orgSel');
  os.innerHTML = ''; os.style.display = ORGS.length > 1 ? '' : 'none';
  ORGS.forEach(function (o) { var op = el('option', { value: o.org_id, text: o.nama }); if (o.org_id === ORG.org_id) op.selected = true; os.appendChild(op); });
  document.getElementById('who').textContent = (ME.nama || ME.email) + ' · ' + (ME.role === 'admin' ? 'Admin' : (ME.divisi.join(', ') || 'Anggota'));
  if (!silent) toast('Organisasi: ' + ORG.nama);
  D = null; render(); load();
}

/* ---------- menu ---------- */
function renderNav() {
  var n = document.getElementById('nav'); n.innerHTML = '';
  TABS.forEach(function (t) {
    var b = el('button', { class: t[0] === TAB ? 'on' : '', onclick: function () { TAB = t[0]; render(); window.scrollTo(0, 0); } }, [svg(ICON[t[0]]), t[1]]);
    if (t[0] === 'pengingat' && window.dueCountToday) { var c = dueCountToday(); if (c) b.appendChild(el('span', { class: 'navbadge', text: String(c) })); }
    if (t[0] === 'ordermanual') { var tl = ordDitolak(); if (tl) b.appendChild(el('span', { class: 'navbadge', title: 'Ditolak finance', text: String(tl) })); }
    if (t[0] === 'program' && D && isAdmin()) { var u = pendingStatus().length; if (u) b.appendChild(el('span', { class: 'navbadge', title: 'Usulan status menunggu persetujuan', text: String(u) })); }
    n.appendChild(b);
  });
  if (KEU) n.appendChild(el('button', { class: 'navkeu', onclick: function () { location.href = '../keuangan/'; } }, [svg(ICON.keuangan), 'Keuangan']));
}
// menu order untuk admin; tombol Keuangan hanya untuk finance & pemilik
async function cekKeuangan() {
  try { var r = await SB.rpc('keu_profil'); KEUP = r.data || null; } catch (e) { KEUP = null; }
  KEU = !!(KEUP && KEUP.finance);
  if (KEUP && KEUP.admin && TAB !== 'ordermanual') muatOrder().catch(function () {});
  if (!D) return;                      // load() yang menyusun menu setelah data siap
  var lama = TAB; hitungTabs();
  if (TAB !== lama) render(); else renderNav();
}
function render() {
  renderNav();
  var label = (TABS.filter(function (t) { return t[0] === TAB; })[0] || ['', 'Aventra Agenda'])[1];
  document.getElementById('ptitle').textContent = label;
  document.getElementById('psub').textContent = SUB[TAB] || '';
  var app = document.getElementById('app'); app.innerHTML = '';
  if (!D) { app.appendChild(el('div', { class: 'loading', text: 'Memuat data…' })); return; }
  var views = { ringkasan: vRingkasan, pengingat: vPengingat, jadwal: vJadwal, program: vProgram, p26: vP26, renstra: vRenstra, goals: vGoals, kpi: vKpi, buatorder: vBuatOrder, ordermanual: vOrderManual, anggota: vAnggota };
  (views[TAB] || vPengingat)(app);
}

/* ---------- unduh Excel (cadangan seperti spreadsheet lama) ---------- */
function loadScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
async function exportExcel() {
  if (!D) return;
  toast('Menyiapkan Excel…');
  try {
    if (!window.XLSX) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
    var t = await SB.from('ag_tables').select('tbl,sheet,headers').order('urut');
    if (t.error) throw t.error;
    var wb = XLSX.utils.book_new();
    t.data.forEach(function (tb) {
      var rows = (D[tb.tbl] || []).map(function (r) {
        return tb.headers.map(function (h) {
          var x = v(r, h);
          if (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)) { var p = x.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
          return x;
        });
      });
      var ws = XLSX.utils.aoa_to_sheet([tb.headers].concat(rows), { cellDates: true, dateNF: 'd mmm yyyy' });
      ws['!cols'] = tb.headers.map(function (h) { return { wch: Math.min(48, Math.max(10, h.length + 2)) }; });
      XLSX.utils.book_append_sheet(wb, ws, tb.sheet.slice(0, 31));
    });
    var stamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, 'AGENDA_' + ORG.nama.toUpperCase().replace(/[^A-Z0-9]+/g, '_') + '_' + stamp + '.xlsx');
    toast('Excel diunduh ✓');
  } catch (e) { toast('Gagal membuat Excel: ' + errMsg(e), true); }
}

/* ---------- mulai ---------- */
async function boot() {
  render();
  try { CFG = await fetch('config.json', { cache: 'no-store' }).then(function (r) { return r.json(); }); } catch (e) { CFG = null; }
  if (!CFG || !CFG.supabaseUrl || /ISI_|XXXX/.test(CFG.supabaseUrl + CFG.anonKey)) {
    var a = document.getElementById('app'); a.innerHTML = '';
    a.appendChild(el('div', { class: 'card' }, [el('h3', { text: 'Aventra Agenda belum dihubungkan ke database' }),
      el('p', { class: 'muted', text: 'Isi supabaseUrl dan anonKey di file agenda/config.json pada repo GitHub, lalu muat ulang halaman ini.' })]));
    return;
  }
  SB = supabase.createClient(CFG.supabaseUrl, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  SB.auth.onAuthStateChange(function (ev, s) {
    if (ev === 'PASSWORD_RECOVERY') { SESSION = s; showLogin(); setLoginMode('baru'); }
  });
  var r = await SB.auth.getSession();
  if (location.hash.indexOf('type=recovery') >= 0) return; // ditangani PASSWORD_RECOVERY
  if (r.data.session) await afterLogin(r.data.session); else showLogin();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
}
document.addEventListener('DOMContentLoaded', boot);

/* Esc menutup jendela formulir yang terbuka */
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  var ovs = document.querySelectorAll('.overlay');
  if (ovs.length) { ovs[ovs.length - 1].remove(); if (!document.querySelector('.overlay')) document.documentElement.classList.remove('no-scroll'); }
});
