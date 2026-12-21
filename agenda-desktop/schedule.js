// Aventra Agenda · logika jadwal — dipakai web (HP & komputer) dan aplikasi tray Windows.
// Semua perhitungan memakai jam lokal perangkat.
(function (root) {
  const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

  function parseHM(s) {
    const [h, m] = String(s).split(':').map(Number);
    return { h: h || 0, m: m || 0 };
  }

  function atTime(day, hm) {
    const d = new Date(day);
    d.setHours(hm.h, hm.m, 0, 0);
    return d;
  }

  function startOfDay(d) {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  }

  function addDays(d, n) {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  }

  function monthMatch(days, d) {
    if (!days || !days.length) return false;
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const date = d.getDate();
    // tanggal 29/30/31 di bulan yang lebih pendek -> jatuh di hari terakhir bulan itu
    return days.some((x) => x === date || (x > last && date === last));
  }

  function scanDays(r, from, pred) {
    const times = (r.times || []).slice().sort();
    if (!times.length) return null;
    const day0 = startOfDay(from);
    for (let i = 0; i < 800; i++) {
      const d = addDays(day0, i);
      if (!pred(d)) continue;
      for (const t of times) {
        const c = atTime(d, parseHM(t));
        if (c > from) return c;
      }
    }
    return null;
  }

  function nextInterval(r, from) {
    const step = Math.max(1, r.interval_minutes || 60) * 60000;
    const wd = r.weekdays && r.weekdays.length ? r.weekdays : null;
    const f = from.getTime();

    if (!r.window_start) {
      const anchor = new Date(r.start_at || Date.now()).getTime();
      let t = anchor;
      if (t <= f) t = anchor + (Math.floor((f - anchor) / step) + 1) * step;
      for (let i = 0; i < 20000; i++) {
        const d = new Date(t);
        if (!wd || wd.includes(d.getDay())) return d;
        t += step;
      }
      return null;
    }

    const ws = parseHM(r.window_start);
    const we = parseHM(r.window_end || '23:59');
    const day0 = startOfDay(from);
    for (let i = 0; i < 800; i++) {
      const d = addDays(day0, i);
      if (wd && !wd.includes(d.getDay())) continue;
      let t = atTime(d, ws).getTime();
      const end = atTime(d, we).getTime();
      if (t <= f) t += (Math.floor((f - t) / step) + 1) * step;
      if (t <= end) return new Date(t);
    }
    return null;
  }

  // Waktu popup berikutnya, SETELAH `from`. null = tidak ada lagi.
  function computeNext(r, from = new Date()) {
    let res = null;
    switch (r.kind) {
      case 'once': {
        const t = r.once_at ? new Date(r.once_at) : null;
        res = t && t > from ? t : null;
        break;
      }
      case 'interval':
        res = nextInterval(r, from);
        break;
      case 'daily':
        res = scanDays(r, from, () => true);
        break;
      case 'weekly':
        res = scanDays(r, from, (d) => (r.weekdays || []).includes(d.getDay()));
        break;
      case 'monthly':
        res = scanDays(r, from, (d) => monthMatch(r.month_days, d));
        break;
    }
    if (res && r.end_date && r.kind !== 'once') {
      const end = new Date(r.end_date + 'T23:59:59');
      if (res > end) res = null;
    }
    return res;
  }

  function fmtDate(d, withYear) {
    if (!d) return '-';
    return new Date(d).toLocaleString('id-ID', {
      weekday: 'short', day: 'numeric', month: 'short',
      year: withYear ? 'numeric' : undefined,
      hour: '2-digit', minute: '2-digit',
    });
  }

  function hm(t) { return String(t).slice(0, 5); }

  function describe(r) {
    const times = (r.times || []).slice().sort().join(', ');
    const wd = (r.weekdays || []).slice().sort().map((i) => DAYS[i]).join(', ');
    let s = '';
    switch (r.kind) {
      case 'once':
        s = 'Sekali · ' + fmtDate(r.once_at, true);
        break;
      case 'interval': {
        const m = r.interval_minutes || 60;
        const h = Math.floor(m / 60), mm = m % 60;
        s = 'Setiap ' + (h ? h + ' jam' : '') + (h && mm ? ' ' : '') + (mm ? mm + ' menit' : '');
        if (r.window_start) s += ` (${hm(r.window_start)}–${hm(r.window_end || '23:59')})`;
        if (wd) s += ' · ' + wd;
        break;
      }
      case 'daily':
        s = 'Setiap hari · ' + times;
        break;
      case 'weekly':
        s = 'Setiap ' + wd + ' · ' + times;
        break;
      case 'monthly':
        s = 'Tiap tgl ' + (r.month_days || []).slice().sort((a, b) => a - b).join(', ') + ' · ' + times;
        break;
    }
    if (r.end_date && r.kind !== 'once') {
      s += ' · s/d ' + new Date(r.end_date + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return s;
  }


  // Pengingat yang harus muncul untuk orang ini sekarang.
  // reminders: baris ag_reminders yang terlihat; states: {reminder_id: {last_seen, snooze_until}}
  // Pengingat terlewat lebih dari maxLateH jam tidak dimunculkan lagi.
  function pickDue(reminders, states, now, maxLateH) {
    const out = [];
    const late = (maxLateH || 12) * 3600000;
    for (const r of reminders || []) {
      const st = (states && states[r.id]) || {};
      const snooze = st.snooze_until ? new Date(st.snooze_until) : null;
      if (snooze && snooze <= now) { out.push({ r, occurrence: r.last_run_at || null, snoozed: true, lateMin: 0 }); continue; }
      if (snooze && snooze > now) continue;
      if (!r.last_run_at) continue;
      const occ = new Date(r.last_run_at);
      if (now - occ > late) continue;
      if (st.last_seen && new Date(st.last_seen) >= occ) continue;
      out.push({ r, occurrence: r.last_run_at, snoozed: false, lateMin: Math.round((now - occ) / 60000) });
    }
    return out;
  }

  // pilihan suara pengingat: [id, nama, file]. File ada di agenda/sound/ (web) dan assets/sounds/ (Windows).
  const SOUNDS = [
    ['bawaan', 'Ting-ting (bawaan)', null],
    ['cihuy', 'Cihuy', 'cihuy.mp3'],
    ['hihuu', 'Hihuu', 'hihuu.mp3'],
    ['wiwok-detok', 'Wiwok detok', 'wiwok-detok.mp3'],
    ['hidup-jokowi', 'Hidup Jokowi', 'hidup-jokowi.mp3'],
    ['saya-akan-lawan', 'Saya akan lawan', 'saya-akan-lawan.mp3'],
    ['berisik', 'Berisik', 'berisik.mp3'],
    ['asli', 'Asli', 'asli.mp3'],
  ];
  function soundInfo(id) { return SOUNDS.find((x) => x[0] === id) || SOUNDS[0]; }

  const api = { computeNext, describe, fmtDate, DAYS, pickDue, SOUNDS, soundInfo };
  /* ---- teks yang mudah dipahami untuk pengingat ----
     waktu (kapan) dipisah dari keterangan (apa & untuk siapa) */
  var KAT_LABEL = { rapat: 'Rapat', program: 'Program kerja', lainnya: 'Pengingat' };
  function friendly(r) {
    var auto = r.source === 'auto', title = String(r.title || ''), what = title, typ = KAT_LABEL[r.kategori] || 'Pengingat';
    var list = typ, now = typ;
    if (auto) {
      var i = title.indexOf(': '), pre = (i > 0 ? title.slice(0, i) : '').toLowerCase();
      if (i > 0) what = title.slice(i + 2);
      typ = /langkah/.test(pre) ? 'Langkah kerja' : /goal/.test(pre) ? 'Goal 2027' : 'Program 2027';
      var obj = typ === 'Langkah kerja' ? 'langkah kerja' : typ === 'Goal 2027' ? 'goal' : 'program';
      var k = r.auto_key || '';
      if (k === 'tenggat-7') { list = 'Seminggu sebelum batas waktu'; now = 'Seminggu lagi batas waktu ' + obj; }
      else if (k === 'tenggat-1') { list = 'Sehari sebelum batas waktu'; now = 'Besok batas waktu ' + obj; }
      else if (k === 'tenggat-0') { list = 'Batas waktu ' + obj; now = 'Hari ini batas waktu ' + obj; }
      else if (k === 'mulai') { list = 'Mulai dijalankan'; now = typ === 'Program 2027' ? 'Program mulai dijalankan bulan ini' : 'Goal mulai dijalankan hari ini'; }
      else if (k === 'selesai') { list = 'Target selesai'; now = 'Goal ditargetkan selesai hari ini'; }
    }
    var untuk = [];
    var tl = r.targets && r.targets.length ? r.targets : (r.target && r.target !== 'Semua' ? [r.target] : []);
    if (r.target === 'Semua') untuk.push('Semua divisi'); else if (tl.length) untuk.push('Divisi ' + tl.join(', '));
    if (r.target_pic) untuk.push('PIC ' + r.target_pic);
    return { auto: auto, what: what, typ: typ, list: list, now: now, untuk: untuk.join(' · ') };
  }
  function relDay(d, from) {
    if (!d) return '';
    var a = new Date(from || Date.now()); a.setHours(0, 0, 0, 0);
    var b = new Date(d); b.setHours(0, 0, 0, 0);
    var n = Math.round((b - a) / 86400000);
    if (n === 0) return 'Hari ini'; if (n === 1) return 'Besok'; if (n === -1) return 'Kemarin';
    if (n < 0) return Math.abs(n) + ' hari lalu';
    if (n < 7) return n + ' hari lagi';
    if (n < 31) return Math.round(n / 7) + ' minggu lagi';
    return Math.round(n / 30) + ' bulan lagi';
  }
  function fmtDay(d) { return d ? new Date(d).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '-'; }
  function fmtTime(d) { return d ? new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.') : ''; }
  api.friendly = friendly; api.relDay = relDay; api.fmtDay = fmtDay; api.fmtTime = fmtTime;

  if (typeof module !== 'undefined') module.exports = api;
  else root.Sched = api;
})(this);
