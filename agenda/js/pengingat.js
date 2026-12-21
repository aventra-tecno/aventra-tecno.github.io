/* Aventra Agenda · Pengingat: daftar, formulir, mesin pengecekan, popup */
var REM = [], REM_STATE = {}, REM_F = { untuk: 'Untuk saya', kat: 'Semua', src: 'Semua' };
var KATEGORI = [['rapat', 'Rapat', 's-run'], ['program', 'Program kerja', 's-ok'], ['lainnya', 'Lainnya', 's-wait']];
var KAT_LABEL = { rapat: 'Rapat', program: 'Program kerja', lainnya: 'Lainnya' };
var JENIS_JADWAL = [['once', 'Sekali'], ['interval', 'Tiap X jam'], ['daily', 'Harian'], ['weekly', 'Mingguan'], ['monthly', 'Tanggal tiap bulan']];
var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function remDivisiOptions() {
  // semua anggota boleh mengirim pengingat ke divisi mana pun (misal undangan rapat)
  return ((ORG && ORG.org_divisi) || []).slice();
}
function canManageRem(r) { return r.source !== 'auto' && (isAdmin() || (ME && r.created_by === ME.email.toLowerCase())); }
function remTargets(r) { return r.targets && r.targets.length ? r.targets : (r.target && r.target !== 'Semua' ? [r.target] : []); }
function tgtLabel(r) { var tl = remTargets(r); var t = r.target === 'Semua' ? 'Semua divisi' : tl.length ? tl.join(', ') : (r.target || ''); if (r.target_pic) t += (t ? ' · ' : '') + 'PIC ' + r.target_pic; return t || '—'; }
function pad2(n) { return String(n).padStart(2, '0'); }
function toLocalInput(x) { var t = new Date(x); return t.getFullYear() + '-' + pad2(t.getMonth() + 1) + '-' + pad2(t.getDate()) + 'T' + pad2(t.getHours()) + ':' + pad2(t.getMinutes()); }
function whenText(x) { return x ? Sched.fmtDate(x, true) : '–'; }

/* ---------- data ---------- */
var BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
async function loadRem() {
  if (!SB || !ORG) return;
  var a = await SB.from('ag_reminders').select('*').eq('org_id', ORG.org_id).order('next_run_at', { ascending: true, nullsFirst: false });
  if (a.error) { toast('Gagal memuat pengingat: ' + errMsg(a.error), true); return; }
  REM = a.data || [];
  var s = await SB.from('ag_reminder_state').select('reminder_id,last_seen,snooze_until');
  REM_STATE = {};
  (s.data || []).forEach(function (x) { REM_STATE[x.reminder_id] = x; });
}
function dueCountToday() {
  var end = new Date(); end.setHours(23, 59, 59, 999);
  return REM.filter(function (r) { return r.active && r.next_run_at && new Date(r.next_run_at) <= end && forMe(r); }).length;
}
function forMe(r) { return r.target === 'Semua' || myDivisi().indexOf(r.target) >= 0 || remTargets(r).some(function (x) { return myDivisi().indexOf(x) >= 0; }) || picMatch(r.target_pic) || (ME && r.created_by === ME.email.toLowerCase()); }

/* ---------- tampilan daftar ---------- */
function vPengingat(app) {
  var top = el('div', { class: 'remtop' });
  top.appendChild(el('button', { class: 'btn gold', text: '+ Pengingat baru', onclick: function () { openRemForm(); } }));
  var notifOk = 'Notification' in window && Notification.permission === 'granted';
  if ('Notification' in window && !notifOk) top.appendChild(el('button', { class: 'btn ghost', text: '🔔 Aktifkan notifikasi di perangkat ini', onclick: function () { Notification.requestPermission().then(function () { render(); }); } }));
  if (CFG && CFG.trayUrl) top.appendChild(el('a', { class: 'btn ghost', href: CFG.trayUrl, target: '_blank', rel: 'noopener', text: '🖥️ Aplikasi Windows (popup di pojok layar)' }));
  app.appendChild(top);

  var untuk = ['Semua', 'Untuk saya'].concat((ORG.org_divisi || []));
  var fl = el('div', { class: 'filters' });
  fl.appendChild(el('div', { class: 'chips' }, untuk.map(function (x) { return el('button', { class: REM_F.untuk === x ? 'on' : '', text: x === 'Semua' ? 'Semua pengingat' : x, onclick: function () { REM_F.untuk = x; render(); } }); })));
  var ks = el('select'); [['Semua', 'Semua kategori']].concat(KATEGORI).forEach(function (k) { var o = el('option', { value: k[0], text: k[0] === 'Semua' ? k[1] : 'Kategori: ' + k[1] }); if (REM_F.kat === k[0]) o.selected = true; ks.appendChild(o); });
  ks.addEventListener('change', function () { REM_F.kat = ks.value; render(); });
  fl.appendChild(ks);
  var ss = el('select'); [['Semua', 'Manual & otomatis'], ['manual', 'Dibuat manual'], ['auto', 'Otomatis dari Program/Goals']].forEach(function (k) { var o = el('option', { value: k[0], text: k[1] }); if (REM_F.src === k[0]) o.selected = true; ss.appendChild(o); });
  ss.addEventListener('change', function () { REM_F.src = ss.value; render(); });
  fl.appendChild(ss);
  app.appendChild(fl);

  var list = REM.filter(function (r) {
    if (REM_F.kat !== 'Semua' && r.kategori !== REM_F.kat) return false;
    if (REM_F.src !== 'Semua' && (r.source || 'manual') !== REM_F.src) return false;
    if (REM_F.untuk === 'Untuk saya') return forMe(r);
    if (REM_F.untuk !== 'Semua') return r.target === REM_F.untuk || remTargets(r).indexOf(REM_F.untuk) >= 0;
    return true;
  });
  var aktif = list.filter(function (r) { return r.active; }), selesai = list.filter(function (r) { return !r.active; });
  var now = new Date(), end = new Date(); end.setHours(23, 59, 59, 999);
  var g = el('div', { class: 'g', style: 'margin-bottom:18px' });
  g.appendChild(tile('Hari ini', aktif.filter(function (r) { return r.next_run_at && new Date(r.next_run_at) <= end; }).length, 'pengingat tersisa', '#B8924A', 's3 k2'));
  g.appendChild(tile('Rapat terjadwal', aktif.filter(function (r) { return r.kategori === 'rapat'; }).length, 'aktif', '#2F5BB7', 's3 k2'));
  g.appendChild(tile('Program kerja', aktif.filter(function (r) { return r.kategori === 'program'; }).length, 'pengingat aktif', '#2E7D57', 's3 k2'));
  g.appendChild(tile('Untuk saya', aktif.filter(forMe).length, (myDivisi().join(', ') || 'Semua') + ' + Semua', '#1E2266', 's3 k2'));
  app.appendChild(g);

  // dikelompokkan per bulan: DESEMBER, JANUARI 2027, FEBRUARI 2027, ...
  if (!aktif.length) app.appendChild(el('div', { class: 'cards' }, [el('div', { class: 'card muted', text: 'Belum ada pengingat aktif untuk pilihan ini. Tekan "+ Pengingat baru".' })]));
  var whenR = function (r) { var st = REM_STATE[r.id] || {}; if (st.snooze_until && new Date(st.snooze_until) > now) return new Date(st.snooze_until); return r.next_run_at ? new Date(r.next_run_at) : null; };
  var items = aktif.map(function (r) { return { r: r, t: whenR(r) }; }).sort(function (x, y) { return (x.t ? x.t.getTime() : 9e15) - (y.t ? y.t.getTime() : 9e15); });
  var curKey = null, wrap = null;
  items.forEach(function (x) {
    var key = x.t ? x.t.getFullYear() * 100 + x.t.getMonth() : 0;
    if (key !== curKey) {
      curKey = key;
      var cnt = items.filter(function (y) { return (y.t ? y.t.getFullYear() * 100 + y.t.getMonth() : 0) === key; }).length;
      var isNow = x.t && x.t.getFullYear() === now.getFullYear() && x.t.getMonth() === now.getMonth();
      var lab = x.t ? BULAN_PANJANG[x.t.getMonth()].toUpperCase() + (x.t.getFullYear() !== now.getFullYear() ? ' ' + x.t.getFullYear() : '') + (isNow ? ' · BULAN INI' : '') : 'TANPA JADWAL';
      app.appendChild(el('div', { class: 'mon-title' + (isNow ? ' now' : '') }, [el('span', { class: 'mon-name', text: x.t ? BULAN_PANJANG[x.t.getMonth()] : 'Tanpa jadwal' }),
        x.t && x.t.getFullYear() !== now.getFullYear() ? el('span', { class: 'mon-year', text: String(x.t.getFullYear()) }) : null, isNow ? el('span', { class: 'mon-year', text: 'bulan ini' }) : null,
        el('em', { text: cnt + ' pengingat' })]));
      wrap = el('div', { class: 'cards' }); app.appendChild(wrap);
    }
    wrap.appendChild(remCard(x.r));
  });
  if (selesai.length) {
    app.appendChild(el('div', { class: 'sec-title', text: 'Sudah lewat / nonaktif (' + selesai.length + ')' }));
    var w2 = el('div', { class: 'cards' });
    selesai.slice(0, 30).forEach(function (r) { w2.appendChild(remCard(r)); });
    app.appendChild(w2);
  }
}

function remCard(r) {
  var k = KATEGORI.filter(function (x) { return x[0] === r.kategori; })[0] || KATEGORI[2];
  var st = REM_STATE[r.id] || {}, f = Sched.friendly(r);
  var when = null, stat = '';
  if (st.snooze_until && new Date(st.snooze_until) > new Date()) { when = st.snooze_until; stat = 'Ditunda'; }
  else if (!r.active) { when = r.last_run_at; stat = r.last_run_at ? 'Sudah lewat' : 'Nonaktif'; }
  else when = r.next_run_at;
  var rel = when && r.active ? Sched.relDay(when) : stat;
  var soon = when && r.active && (rel === 'Hari ini' || rel === 'Besok');
  var prog = r.row_id && D && D.program ? D.program.filter(function (p) { return p._row === r.row_id; })[0] : null;
  // 1) WAKTU — kapan pengingat muncul
  var wbox = el('div', { class: 'rc-when' + (soon ? ' soon' : '') }, [
    el('div', { class: 'rc-day', text: when ? Sched.fmtDay(when) : 'Tidak ada jadwal lagi' }),
    el('div', { class: 'rc-time' }, [when ? el('span', { text: 'Pukul ' + Sched.fmtTime(when) }) : null, rel ? el('em', { text: rel }) : null])]);
  // 2) KETERANGAN — apa & untuk siapa
  var info = el('div', { class: 'rc-info' }, [
    el('div', { class: 'rc-kind ' + k[0] }, [el('i'), f.list]),
    el('div', { class: 'rc-title', text: f.what }),
    el('div', { class: 'rc-for' }, [f.typ !== f.list ? el('span', { class: 'rc-typ', text: f.typ }) : null, f.untuk ? el('span', { text: 'Untuk ' + f.untuk }) : null])]);
  var det = [];
  if (!f.auto && r.note) det.push(el('div', { class: 'rc-note', text: r.note }));
  var meta = [
    f.auto ? null : el('div', null, [el('small', { text: 'Pengulangan' }), Sched.describe(r)]),
    r.lokasi ? el('div', null, [el('small', { text: 'Tempat / link' }), /^https?:\/\//.test(r.lokasi) ? el('a', { href: r.lokasi, target: '_blank', rel: 'noopener', text: r.lokasi }) : r.lokasi]) : null,
    prog && !f.auto ? el('div', null, [el('small', { text: 'Program' }), d(prog, 'Program')]) : null,
    r.sound ? el('div', null, [el('small', { text: 'Suara' }), Sched.soundInfo(r.sound)[1]]) : null,
    f.auto ? null : el('div', null, [el('small', { text: 'Dibuat oleh' }), r.created_by])
  ].filter(Boolean);
  if (meta.length) det.push(el('div', { class: 'meta rc-meta' }, meta));
  var kids = [el('div', { class: 'rc-top' }, [wbox, f.auto ? el('span', { class: 'rc-auto', text: 'Otomatis' }) : null]), info].concat(det);
  if (r.source === 'auto') {
    var src = r.row_id && D ? ['program', 'goals', 'steps'].map(function (t) { return [t, (D[t] || []).filter(function (x) { return x._row === r.row_id; })[0]]; }).filter(function (x) { return x[1]; })[0] : null;
    kids.push(el('div', { class: 'row-acts' }, [

      src ? el('button', { class: 'btn ghost', text: 'Buka ' + (src[0] === 'program' ? 'program' : 'goal'), onclick: function () { if (src[0] === 'program') { F.div = d(src[1], 'Divisi') || 'Semua'; TAB = 'program'; } else { TAB = 'goals'; var gk = src[0] === 'goals' ? goalKey(d(src[1], 'Goals 2027')) : d(src[1], 'Goal'); (D.goals || []).forEach(function (g, i) { if (goalKey(d(g, 'Goals 2027')) === gk) GOAL_TAB = i; }); } render(); window.scrollTo(0, 0); } }) : null]));
  }
  if (canManageRem(r)) {
    kids.push(el('div', { class: 'row-acts' }, [
      el('button', { class: 'btn ghost', text: r.active ? 'Nonaktifkan' : 'Aktifkan lagi', onclick: function () { toggleRem(r); } }),
      el('button', { class: 'btn ghost', text: 'Ubah', onclick: function () { openRemForm(r); } }),
      el('button', { class: 'btn ghost danger', text: 'Hapus', onclick: function () { delRem(r); } })
    ]));
  }
  return el('div', { class: 'card pc remcard' + (r.active ? '' : ' off') }, kids);
}

async function toggleRem(r) {
  var upd = { active: !r.active };
  if (!r.active) {
    var base = Object.assign({}, r, r.kind === 'interval' ? { start_at: new Date().toISOString() } : {});
    var nx = Sched.computeNext(base, new Date());
    if (!nx) { toast('Jadwalnya sudah lewat — ubah dulu waktunya.', true); return; }
    upd.next_run_at = nx.toISOString();
    if (r.kind === 'interval') upd.start_at = base.start_at;
  }
  var res = await SB.from('ag_reminders').update(upd).eq('id', r.id);
  if (res.error) toast('Gagal: ' + errMsg(res.error), true); else { toast(upd.active ? 'Diaktifkan' : 'Dinonaktifkan'); await loadRem(); render(); }
}
async function delRem(r) {
  if (!confirm('Hapus pengingat "' + r.title + '"?')) return;
  var res = await SB.from('ag_reminders').delete().eq('id', r.id);
  if (res.error) toast('Gagal hapus: ' + errMsg(res.error), true); else { toast('Dihapus'); await loadRem(); render(); }
}

/* tombol di kartu Program 2027 */
function remButton(r) {
  var n = REM.filter(function (x) { return x.row_id === r._row && x.active; }).length;
  return el('div', { style: 'margin-top:10px' }, [el('button', { class: 'btn ghost', text: '⏰ Buat pengingat' + (n ? ' (' + n + ' aktif)' : ''), onclick: function () {
    var t = v(r, 'Tenggat'), once = null;
    if (t) { once = new Date(t + 'T09:00:00'); once.setDate(once.getDate() - 7); if (once < new Date()) once = new Date(t + 'T09:00:00'); }
    openRemForm(null, { kategori: 'program', target: d(r, 'Divisi') || 'Semua', title: d(r, 'Program'), row_id: r._row,
      note: t ? 'Tenggat ' + fmtDate(t) : '', kind: once && once > new Date() ? 'once' : 'weekly', once_at: once ? once.toISOString() : null, weekdays: [1], times: ['09:00'] });
  } })]);
}

/* ---------- formulir ---------- */
function openRemForm(r, preset) {
  var editing = !!r;
  var x = Object.assign({ kategori: 'rapat', target: 'Semua', kind: 'once', times: [], weekdays: [], month_days: [], interval_minutes: 120 }, preset || {}, r || {});
  var times = (x.times || []).slice(), wdays = (x.weekdays || []).slice(), mdays = (x.month_days || []).slice();
  var kind = x.kind, kat = x.kategori;

  var ov = el('div', { class: 'overlay' });
  var box = el('div', { class: 'card modal' });
  ov.appendChild(box);
  function close() { ov.remove(); document.documentElement.classList.remove('no-scroll'); }
  ov.addEventListener('click', function (e) { if (e.target === ov) close(); });

  var fTitle = el('input', { type: 'text', placeholder: 'contoh: Rapat evaluasi bulanan', maxlength: 160 }); fTitle.value = x.title || '';
  var fNote = el('textarea', { placeholder: 'Agenda, bahan yang perlu dibawa, dll. (opsional)' }); fNote.value = x.note || '';
  var fLok = el('input', { type: 'text', placeholder: 'Ruang rapat / link Zoom / Google Meet' }); fLok.value = x.lokasi || '';
  // UNTUK: bisa pilih beberapa divisi sekaligus (misal rapat dengan divisi tertentu)
  var opts = remDivisiOptions(); remTargets(x).forEach(function (t) { if (opts.indexOf(t) < 0) opts.push(t); });
  var SEL = x.target === 'Semua' ? [] : remTargets(x).slice();
  var fTarget = el('div', { class: 'chips tgtpick' });
  Object.defineProperty(fTarget, 'value', { get: function () { return SEL.length ? SEL[0] : 'Semua'; } });
  fTarget.list = function () { return SEL.slice(); };
  function drawT() {
    fTarget.innerHTML = '';
    var all = el('button', { type: 'button', class: SEL.length ? '' : 'on', text: 'Semua divisi', onclick: function () { SEL = []; drawT(); fTarget.dispatchEvent(new Event('change')); } });
    fTarget.appendChild(all);
    opts.forEach(function (o) {
      var on = SEL.indexOf(o) >= 0, mine = myDivisi().indexOf(o) >= 0;
      fTarget.appendChild(el('button', { type: 'button', class: (on ? 'on' : '') + (mine ? ' mine' : ''), title: mine ? 'Divisi Anda' : '', text: (on ? '✓ ' : '') + o, onclick: function () {
        if (on) SEL = SEL.filter(function (z) { return z !== o; }); else SEL.push(o);
        drawT(); fTarget.dispatchEvent(new Event('change')); } }));
    });
  }
  drawT();
  var fProg = el('select'); fProg.appendChild(el('option', { value: '', text: '— tidak terkait program —' }));
  (D && D.program || []).filter(function (p) { return isAdmin() || myDivisi().indexOf(d(p, 'Divisi')) >= 0 || p._row === x.row_id; }).forEach(function (p) { var op = el('option', { value: p._row, text: d(p, 'Divisi') + ' · ' + d(p, 'Program') }); if (p._row === x.row_id) op.selected = true; fProg.appendChild(op); });
  var fOnce = el('input', { type: 'datetime-local' });
  var dflt = new Date(Date.now() + 3600000); dflt.setMinutes(0, 0, 0);
  fOnce.value = toLocalInput(x.once_at || dflt);
  var fH = el('input', { type: 'number', min: 0, max: 168, value: Math.floor((x.interval_minutes || 120) / 60) });
  var fM = el('input', { type: 'number', min: 0, max: 59, value: (x.interval_minutes || 120) % 60 });
  var fWin = el('input', { type: 'checkbox' }); fWin.checked = !!x.window_start;
  var fWs = el('input', { type: 'time', value: (x.window_start || '08:00').slice(0, 5) });
  var fWe = el('input', { type: 'time', value: (x.window_end || '17:00').slice(0, 5) });
  var fTime = el('input', { type: 'time', value: '09:00' });
  var fEnd = el('input', { type: 'date' }); fEnd.value = x.end_date || '';
  var preview = el('div', { class: 'preview' });
  var fSound = el('select');
  fSound.appendChild(el('option', { value: '', text: 'Ikut suara bawaan (' + Sched.soundInfo(ORG.org_sound || 'bawaan')[1] + ')' }));
  Sched.SOUNDS.forEach(function (sd) { var op = el('option', { value: sd[0], text: sd[1] }); if (x.sound === sd[0]) op.selected = true; fSound.appendChild(op); });
  var soundWrap = el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'SUARA PENGINGAT' }), el('div', { class: 'saverow' }, [fSound,
    el('button', { type: 'button', class: 'btn ghost', text: '▶ Dengar', onclick: function () { playSound(fSound.value || ORG.org_sound || 'bawaan'); } })])]);

  var katSeg = segment(KATEGORI.map(function (k) { return [k[1], k[2]]; }), KAT_LABEL[kat], function (lbl) { kat = KATEGORI.filter(function (k) { return k[1] === lbl; })[0][0]; draw(); });
  var kindSeg = segment(JENIS_JADWAL.map(function (k) { return [k[1], 's-wait']; }), JENIS_JADWAL.filter(function (k) { return k[0] === kind; })[0][1], function (lbl) { kind = JENIS_JADWAL.filter(function (k) { return k[1] === lbl; })[0][0]; draw(); });

  var dyn = el('div');
  function chipRow(items, sel, label) {
    var w = el('div', { class: 'gpick' });
    items.forEach(function (it) {
      var b = el('button', { type: 'button', class: sel.indexOf(it[0]) >= 0 ? 'on' : '', text: it[1], onclick: function () {
        var i = sel.indexOf(it[0]); if (i >= 0) sel.splice(i, 1); else sel.push(it[0]); b.classList.toggle('on'); updPreview();
      } });
      w.appendChild(b);
    });
    return el('div', { class: 'field' }, [el('span', { class: 'fl', text: label }), w]);
  }
  function timesBox() {
    var chips = el('div', { class: 'gpick' });
    function drawT() {
      chips.innerHTML = '';
      times.slice().sort().forEach(function (t) { chips.appendChild(el('button', { type: 'button', class: 'on', text: t + '  ✕', onclick: function () { times = times.filter(function (y) { return y !== t; }); drawT(); updPreview(); } })); });
    }
    drawT();
    return el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'JAM MUNCUL' }),
      el('div', { class: 'saverow' }, [fTime, el('button', { type: 'button', class: 'btn ghost', text: '+ Tambah jam', onclick: function () { if (fTime.value && times.indexOf(fTime.value) < 0) times.push(fTime.value); drawT(); updPreview(); } })]), chips]);
  }
  function draw() {
    dyn.innerHTML = '';
    lokWrap.style.display = kat === 'rapat' ? '' : 'none';
    progWrap.style.display = kat === 'program' ? '' : 'none';
    if (kind === 'once') dyn.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'TANGGAL & JAM' }), fOnce]));
    if (kind === 'interval') {
      dyn.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'MUNCUL SETIAP' }), el('div', { class: 'saverow', style: 'align-items:center' }, [fH, el('span', { text: 'jam' }), fM, el('span', { text: 'menit' })])]));
      var wb = el('div', { class: 'saverow', style: 'align-items:center;display:' + (fWin.checked ? 'flex' : 'none') }, [fWs, el('span', { text: 's/d' }), fWe]);
      fWin.onchange = function () { wb.style.display = fWin.checked ? 'flex' : 'none'; updPreview(); };
      dyn.appendChild(el('label', { class: 'checkl' }, [fWin, ' Hanya di jam kerja']));
      dyn.appendChild(wb);
      dyn.appendChild(chipRow([1, 2, 3, 4, 5, 6, 0].map(function (i) { return [i, HARI[i]]; }), wdays, 'HARI AKTIF (KOSONG = SETIAP HARI)'));
    }
    if (kind === 'weekly') dyn.appendChild(chipRow([1, 2, 3, 4, 5, 6, 0].map(function (i) { return [i, HARI[i]]; }), wdays, 'PILIH HARI'));
    if (kind === 'monthly') dyn.appendChild(chipRow(Array.from({ length: 31 }, function (_, i) { return [i + 1, String(i + 1)]; }), mdays, 'PILIH TANGGAL (29–31 IKUT AKHIR BULAN)'));
    if (['daily', 'weekly', 'monthly'].indexOf(kind) >= 0) dyn.appendChild(timesBox());
    if (kind !== 'once') dyn.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'BERHENTI SETELAH TANGGAL (OPSIONAL)' }), fEnd]));
    updPreview();
  }
  function read() {
    var t = times.length ? times.slice() : (fTime.value ? [fTime.value] : []);
    var o = {
      org_id: ORG.org_id, title: fTitle.value.trim(), note: fNote.value.trim() || null, kategori: kat, target: fTarget.value, targets: fTarget.list(),
      lokasi: kat === 'rapat' ? (fLok.value.trim() || null) : null, row_id: kat === 'program' ? (fProg.value || null) : null,
      kind: kind, once_at: null, interval_minutes: null, window_start: null, window_end: null, times: null, weekdays: null, month_days: null,
      end_date: kind !== 'once' ? (fEnd.value || null) : null,
      start_at: editing && r.kind === 'interval' && kind === 'interval' && r.interval_minutes === (num(fH.value) * 60 + num(fM.value)) ? r.start_at : new Date().toISOString()
    };
    if (isAdmin()) o.sound = fSound.value || null;
    if (kind === 'once') o.once_at = fOnce.value ? new Date(fOnce.value).toISOString() : null;
    if (kind === 'interval') { o.interval_minutes = num(fH.value) * 60 + num(fM.value); if (fWin.checked) { o.window_start = fWs.value; o.window_end = fWe.value; } o.weekdays = wdays.length ? wdays.slice() : null; }
    if (kind === 'daily') o.times = t;
    if (kind === 'weekly') { o.times = t; o.weekdays = wdays.slice(); }
    if (kind === 'monthly') { o.times = t; o.month_days = mdays.slice().sort(function (a, b) { return a - b; }); }
    return o;
  }
  function check(o) {
    if (!o.title) return 'Isi judul pengingat.';
    if (o.kind === 'once' && !o.once_at) return 'Pilih tanggal & jam.';
    if (o.kind === 'interval' && o.interval_minutes < 15) return 'Interval minimal 15 menit.';
    if (o.kind === 'interval' && o.window_start && o.window_start >= o.window_end) return 'Jam mulai harus sebelum jam selesai.';
    if (['daily', 'weekly', 'monthly'].indexOf(o.kind) >= 0 && !o.times.length) return 'Tambahkan minimal satu jam.';
    if (o.kind === 'weekly' && !o.weekdays.length) return 'Pilih minimal satu hari.';
    if (o.kind === 'monthly' && !o.month_days.length) return 'Pilih minimal satu tanggal.';
    return null;
  }
  function updPreview() {
    var o = read(), e = check(o);
    if (e && o.title) { preview.className = 'preview bad'; preview.textContent = e; return; }
    var nx = e ? null : Sched.computeNext(o, new Date());
    if (!nx) { preview.className = 'preview bad'; preview.textContent = e || 'Waktunya sudah lewat / tidak ada jadwal berikutnya.'; return; }
    var n2 = o.kind !== 'once' ? Sched.computeNext(o, nx) : null;
    preview.className = 'preview';
    preview.textContent = '⏭ Muncul pertama ' + Sched.fmtDate(nx, true) + (n2 ? ' · lalu ' + Sched.fmtDate(n2, true) : '') + ' · untuk ' + (o.target === 'Semua' ? 'semua divisi' : 'divisi ' + o.targets.join(', '));
  }
  [fTitle, fOnce, fH, fM, fWs, fWe, fEnd, fTarget].forEach(function (i) { i.addEventListener('input', updPreview); i.addEventListener('change', updPreview); });

  var lokWrap = el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'TEMPAT / LINK RAPAT' }), fLok]);
  var progWrap = el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'PROGRAM TERKAIT' }), fProg]);
  var saveBtn = el('button', { class: 'btn gold', text: editing ? 'Simpan perubahan' : 'Simpan pengingat' });
  saveBtn.addEventListener('click', async function () {
    var o = read(), e = check(o);
    if (e) { toast(e, true); return; }
    var nx = Sched.computeNext(o, new Date());
    if (!nx) { toast('Waktunya sudah lewat — pilih waktu lain.', true); return; }
    o.next_run_at = nx.toISOString(); o.active = true;
    saveBtn.disabled = true;
    var res = editing ? await SB.from('ag_reminders').update(o).eq('id', r.id) : await SB.from('ag_reminders').insert(o);
    saveBtn.disabled = false;
    if (res.error) { toast('Gagal menyimpan: ' + errMsg(res.error), true); return; }
    toast(editing ? 'Pengingat diperbarui ✓' : 'Pengingat tersimpan ✓');
    close(); await loadRem(); TAB = 'pengingat'; render();
  });

  box.appendChild(el('div', { class: 'modal-head' }, [el('h3', { text: editing ? 'Ubah pengingat' : 'Pengingat baru' }), el('button', { class: 'x', text: '✕', onclick: close })]));
  box.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'JUDUL' }), fTitle]));
  box.appendChild(el('span', { class: 'fl', text: 'KATEGORI' })); box.appendChild(katSeg);
  box.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'UNTUK DIVISI — BISA PILIH LEBIH DARI SATU' }), fTarget]));
  box.appendChild(progWrap);
  box.appendChild(lokWrap);
  box.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'CATATAN' }), fNote]));
  if (isAdmin()) box.appendChild(soundWrap);
  box.appendChild(el('span', { class: 'fl', text: 'JADWAL' })); box.appendChild(kindSeg);
  box.appendChild(dyn);
  box.appendChild(preview);
  box.appendChild(el('div', { class: 'row-acts', style: 'justify-content:flex-end' }, [el('button', { class: 'btn ghost', text: 'Batal', onclick: close }), saveBtn]));
  document.body.appendChild(ov);
  document.documentElement.classList.add('no-scroll');
  draw();
  setTimeout(function () { if (!fTitle.value) fTitle.focus(); }, 60);
}

/* ---------- mesin pengecekan + popup ---------- */
var ENGINE = null, POPQ = [], POPCUR = null, AUDIO = null, BEEP_T = null, TITLE_T = null, CHECKING = false;
var DEVICE = (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'HP' : 'Web') + ' · ' + (navigator.platform || '');
function startEngine() { stopEngine(); ENGINE = setInterval(checkDue, 30000); setTimeout(checkDue, 1500); }
function stopEngine() { clearInterval(ENGINE); ENGINE = null; }
document.addEventListener('visibilitychange', function () { if (!document.hidden) checkDue(); });
document.addEventListener('pointerdown', function () { try { AUDIO = AUDIO || new (window.AudioContext || window.webkitAudioContext)(); if (AUDIO.state === 'suspended') AUDIO.resume(); } catch (e) {} }, { once: true });

async function checkDue() {
  if (!SB || !ME || !ORG || CHECKING) return;
  CHECKING = true;
  try {
    await loadRem();
    var now = new Date(), moved = false;
    var mine = REM.filter(forMe);
    for (var i = 0; i < mine.length; i++) {
      var r = mine[i];
      if (r.active && r.next_run_at && new Date(r.next_run_at) <= now) {
        var nx = Sched.computeNext(r, now); // jadwal yang terlewat tidak ditumpuk
        await SB.rpc('ag_advance', { p_id: r.id, p_expected: r.next_run_at, p_next: nx ? nx.toISOString() : null });
        moved = true;
      }
    }
    if (moved) await loadRem();
    var due = Sched.pickDue(REM.filter(forMe), REM_STATE, now, 12);
    for (var j = 0; j < due.length; j++) {
      var it = due[j];
      if (POPQ.some(function (q) { return q.r.id === it.r.id; }) || (POPCUR && POPCUR.r.id === it.r.id)) continue;
      var st = { reminder_id: it.r.id, user_id: ME.uid, snooze_until: null };
      if (it.occurrence) st.last_seen = it.occurrence;
      await SB.from('ag_reminder_state').upsert(st);
      REM_STATE[it.r.id] = Object.assign(REM_STATE[it.r.id] || {}, st);
      SB.from('ag_reminder_logs').insert({ org_id: it.r.org_id, reminder_id: it.r.id, action: 'shown', device: DEVICE, occurrence: it.occurrence }).then(function () {});
      showPop(it);
    }
    if (TAB === 'pengingat' && !document.querySelector('.overlay')) render(); else renderNav();
  } catch (e) { /* jaringan putus: coba lagi di putaran berikutnya */ }
  finally { CHECKING = false; }
}

function beep() {
  if (!AUDIO) return;
  try {
    var t0 = AUDIO.currentTime;
    [0, 0.22, 0.44].forEach(function (dt, i) {
      var o = AUDIO.createOscillator(), g = AUDIO.createGain();
      o.frequency.value = i === 2 ? 1046 : 880;
      g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(0.35, t0 + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.2);
      o.connect(g).connect(AUDIO.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.22);
    });
  } catch (e) {}
}
function soundIdFor(r) { return (r && r.sound) || (ORG && ORG.org_sound) || 'bawaan'; }
var CUR_AUDIO = null;
function playSound(id) {
  var info = Sched.soundInfo(id);
  try { if (CUR_AUDIO) { CUR_AUDIO.pause(); CUR_AUDIO = null; } } catch (e) {}
  if (!info[2]) { beep(); return; }
  try { CUR_AUDIO = new Audio('sound/' + info[2]); CUR_AUDIO.play().catch(function () { beep(); }); } catch (e) { beep(); }
}
function popMeta(it) {
  var r = it.r, f = Sched.friendly(r), m = [f.now];
  if (it.lateMin >= 5) m.push('terlambat ' + (it.lateMin >= 60 ? Math.round(it.lateMin / 60) + ' jam' : it.lateMin + ' menit'));
  return m.join(' · ');
}
async function osNotify(it) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  var r = it.r, f = Sched.friendly(r), body = [popMeta(it), f.untuk ? 'Untuk: ' + f.untuk : '', r.lokasi, f.auto ? '' : r.note].filter(Boolean).join('\n');
  var opts = { body: body, tag: 'ag-' + r.id, renotify: true, requireInteraction: true, icon: 'img/icon-192.png', badge: 'img/icon-192.png' };
  try { var reg = await navigator.serviceWorker.getRegistration(); if (reg) { await reg.showNotification('⏰ ' + f.what, opts); return; } } catch (e) {}
  try { new Notification('⏰ ' + f.what, opts); } catch (e) {}
}
function showPop(it) { POPQ.push(it); osNotify(it); if (!POPCUR) nextPop(); else drawPop(); }
function nextPop() {
  POPCUR = POPQ.shift() || null;
  clearInterval(BEEP_T); clearInterval(TITLE_T);
  try { if (CUR_AUDIO && !POPCUR) { CUR_AUDIO.pause(); CUR_AUDIO = null; } } catch (e) {}
  var ov = document.getElementById('pop');
  if (!POPCUR) { ov.style.display = 'none'; document.title = (ORG ? ORG.nama + ' · ' : '') + 'Aventra Agenda'; return; }
  drawPop(); ov.style.display = 'flex';
  var sid = soundIdFor(POPCUR.r); playSound(sid);
  var n = 0; BEEP_T = setInterval(function () { if (++n <= 4) playSound(sid); else clearInterval(BEEP_T); }, 60000);
  var f = false; TITLE_T = setInterval(function () { document.title = (f = !f) ? '⏰ ' + Sched.friendly(POPCUR.r).what : 'Aventra Agenda'; }, 1000);
}
function drawPop() {
  if (!POPCUR) return;
  var r = POPCUR.r;
  var f = Sched.friendly(r);
  document.getElementById('popTitle').textContent = f.what;
  document.getElementById('popMeta').textContent = popMeta(POPCUR);
  var nt = [f.typ + (f.untuk ? ' · untuk ' + f.untuk : ''), f.auto ? '' : r.note].filter(Boolean).join('\n');
  var note = document.getElementById('popNote'); note.textContent = nt; note.style.display = nt ? '' : 'none';
  var lok = document.getElementById('popLok'); lok.innerHTML = '';
  if (r.lokasi) lok.appendChild(/^https?:\/\//.test(r.lokasi) ? el('a', { href: r.lokasi, target: '_blank', rel: 'noopener', text: '📍 ' + r.lokasi }) : document.createTextNode('📍 ' + r.lokasi));
  lok.style.display = r.lokasi ? '' : 'none';
  document.getElementById('popQ').textContent = POPQ.length ? '+' + POPQ.length + ' pengingat lain menunggu' : '';
}
async function closeOsNotif(id) { try { var reg = await navigator.serviceWorker.getRegistration(); ((await reg.getNotifications({ tag: 'ag-' + id })) || []).forEach(function (n) { n.close(); }); } catch (e) {} }
async function popAction(action, minutes) {
  var it = POPCUR; if (!it) return;
  nextPop(); closeOsNotif(it.r.id);
  if (it.test) return;
  if (action === 'done') SB.from('ag_reminder_logs').insert({ org_id: it.r.org_id, reminder_id: it.r.id, action: 'done', device: DEVICE, occurrence: it.occurrence }).then(function () {});
  if (action === 'snooze') {
    var until = new Date(Date.now() + minutes * 60000).toISOString();
    var st = { reminder_id: it.r.id, user_id: ME.uid, snooze_until: until };
    var res = await SB.from('ag_reminder_state').upsert(st);
    if (res.error) { toast('Gagal menunda: ' + errMsg(res.error), true); return; }
    REM_STATE[it.r.id] = Object.assign(REM_STATE[it.r.id] || {}, st);
    SB.from('ag_reminder_logs').insert({ org_id: it.r.org_id, reminder_id: it.r.id, action: 'snoozed', device: DEVICE, occurrence: it.occurrence }).then(function () {});
    toast('Ditunda ' + (minutes >= 60 ? minutes / 60 + ' jam' : minutes + ' menit'));
    if (TAB === 'pengingat') render();
  }
}
function testPop() { showPop({ r: { id: 'test', title: 'Uji pengingat berhasil 🎉', note: 'Begini tampilan popup saat jadwal tiba.', kategori: 'rapat', target: 'Semua', lokasi: 'Ruang rapat lantai 2' }, lateMin: 0, test: true }); }
