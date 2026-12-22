/* =====================================================================
   AVENTRA KEUANGAN — app.aventra.id/keuangan
   Sumber order:
     mahyra : ERP Mahyra — dibaca & di-approve lewat penghubung antar database
              (keu_jembatan -> jembatan_keuangan -> audit_order), jadi statusnya
              sama dengan menu Audit Order di Portal Office
     mc     : aplikasi MC Surabaya (Google Sheets lewat Apps Script)
     manual : order yang dicatat admin di sini (tabel keu_manual)
   Database & login memakai Supabase Aventra Agenda (../agenda/config.json),
   jadi yang sudah masuk di Agenda langsung masuk di sini.
   Alamat & kunci Apps Script diambil dari database setelah login finance.
   ===================================================================== */
'use strict';
let sb = null;

/* ---------- utilitas ---------- */
const $ = (s, a = document) => a.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => (n < 0 ? '−' : '') + 'Rp ' + Math.abs(Math.round(Number(n) || 0)).toLocaleString('id-ID');
const rpPendek = n => n >= 1e9 ? koma(n / 1e9) + ' M' : n >= 1e6 ? koma(n / 1e6) + ' jt' : n >= 1e3 ? koma(n / 1e3) + ' rb' : String(n);
const koma = n => n.toLocaleString('id-ID', { maximumFractionDigits: 1 });
const angka = v => Number(String(v ?? '').replace(/\D/g, '')) || 0;
const jumlah = a => a.reduce((t, o) => t + o.total, 0);
const fHari = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
const hariIni = () => fHari.format(new Date());
const utc = s => new Date(s + 'T00:00:00Z');
const geser = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const akhirBulan = b => { const [y, m] = b.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const tgl = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => s ? utc(s).toLocaleDateString('id-ID', { ...o, timeZone: 'UTC' }) : '-';
const waktu = s => s ? new Date(s).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const nomorWa = t => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d; return d; };
const lebar = () => matchMedia('(min-width:960px)').matches;

const IK = {
  omzet: '<path d="M4 20h16"/><rect x="5" y="12" width="3.6" height="6" rx="1"/><rect x="10.2" y="7" width="3.6" height="11" rx="1"/><rect x="15.4" y="3.5" width="3.6" height="14.5" rx="1"/>',
  cek: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z"/><path d="M8.8 12.2l2.2 2.2 4.3-4.6"/>',
  buat: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  manual: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  atur: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c0-3.8 3.4-6.3 7.5-6.3s7.5 2.5 7.5 6.3z"/>',
  segar: '<path d="M20 11a8 8 0 00-14.9-3.5M4 4.5v3.9h3.9"/><path d="M4 13a8 8 0 0014.9 3.5M20 19.5v-3.9h-3.9"/>',
  balik: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>'
};
const ik = (n, u = 22) => `<svg viewBox="0 0 24 24" width="${u}" height="${u}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IK[n]}</svg>`;

let tPesan;
function pesan(t, buruk) {
  const p = $('#pesan'); p.textContent = t; p.className = 'on' + (buruk ? ' buruk' : '');
  clearTimeout(tPesan); tPesan = setTimeout(() => p.className = '', buruk ? 5000 : 2600);
}
async function rpc(nama, isi) {
  const { data, error } = await sb.rpc(nama, isi);
  if (error) {
    if (error.code === 'PGRST202') throw new Error('Database keuangan belum dipasang. Jalankan 1_AGENDA_keuangan.sql di Supabase Agenda dulu.');
    throw new Error(/fetch/i.test(error.message) ? 'Tidak ada koneksi internet' : error.message);
  }
  return data;
}

/* ---------- keadaan ---------- */
let AKU = null, HAL = '', MC = null, JALAN = 0, SIBUK = false;
const D = { cek: [], omzet: [], galat: {} };
const S = {
  st: 'menunggu', bisnis: '', q: '', pilih: null,
  per: 'bulan', dari: '', sampai: '', dasar: 'disetujui',
  stManual: '', form: null
};
const BUKTI = new Map();
const ST = { menunggu: 'Perlu dicek', belum: 'Belum ada bukti', ditolak: 'Ditolak', disetujui: 'Disetujui', batal: 'Batal' };
const bisnis = id => AKU.bisnis.find(b => b.id === id) || { nama: 'Bisnis lain' };
const warna = id => { const i = AKU.bisnis.findIndex(b => b.id === id); return `var(--b${i < 0 || i > 4 ? 5 : i})`; };

/* ---------- ambil & samakan data ---------- */
const metodeNama = m => ({ tunai: 'Tunai', cash: 'Tunai', qris: 'QRIS' }[String(m || '').toLowerCase()] || 'Transfer');

function dariMahyra(p) {
  const batal = p.status === 'batal' || p.status_bayar === 'batal';
  const st = batal ? 'batal' : ['disetujui', 'ditolak'].includes(p.audit_status) ? p.audit_status : p.status_bayar === 'lunas' ? 'menunggu' : 'belum';
  return {
    src: 'mahyra', id: p.id, nomor: p.nomor, bisnis: 'mahyra', cabang: p.cabang, tanggal: p.tanggal, jam: p.jam,
    nama: p.nama || '-', wa: p.wa, layanan: p.item.map(i => i.nama + (i.terapis ? ` (${i.terapis})` : '')).join('\n'),
    total: Number(p.total) || 0, metode: metodeNama(p.metode), rekening: p.rekening, catatan: p.catatan, admin: p.admin,
    adaBukti: p.ada_bukti, st, oleh: p.audit_oleh, kapan: p.audit_waktu, alasan: p.audit_catatan
  };
}
function dariMc(r, audit) {
  const total = Number(r.total) || 0, bukti = String(r.bukti || ''), a = audit.get(String(r.id));
  const metode = r.bayar === 'Cash' ? 'Tunai' : 'Transfer';
  // Keputusan hanya berlaku untuk nominal & bukti yang dulu dicek finance.
  const berubah = !!a && (Number(a.nominal) !== total || a.bukti !== bukti);
  const st = a && !berubah ? a.keputusan : bukti || metode === 'Tunai' ? 'menunggu' : 'belum';
  return {
    src: 'mc', id: String(r.id), nomor: r.no, bisnis: 'mc', tanggal: r.tanggal, jam: r.waktu, nama: r.nama || '-', wa: r.wa,
    layanan: [r.pesanan, r.merk].filter(Boolean).join(' · '), total, metode, alamat: r.alamat,
    petugas: (r.cleaners || []).join(', '), adaBukti: !!bukti, bukti, st, berubah: berubah ? a : null,
    oleh: a && !berubah ? a.oleh : '', kapan: a && !berubah ? a.waktu : '', alasan: a && !berubah ? a.catatan : ''
  };
}
function dariManual(m) {
  const st = m.batal ? 'batal' : m.audit_status !== 'belum' ? m.audit_status : m.ada_bukti || m.metode === 'Tunai' ? 'menunggu' : 'belum';
  return {
    src: 'manual', id: m.id, nomor: m.nomor, bisnis: m.bisnis_id, tanggal: m.tanggal, nama: m.nama, wa: m.wa, layanan: m.layanan,
    total: Number(m.total) || 0, metode: m.metode, rekening: m.rekening, catatan: m.catatan, admin: m.admin, adaBukti: m.ada_bukti,
    diubah: m.diubah, st, oleh: m.audit_oleh, kapan: m.audit_waktu, alasan: m.audit_catatan
  };
}
async function muatMc() {
  const m = await rpc('keu_mc');
  const r = await fetch(m.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'list', key: m.key }) });
  if (!r.ok) throw new Error('Server MC tidak merespons (' + r.status + ')');
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Data MC tidak terbaca');
  const audit = new Map(m.audit.map(a => [a.ref_id, a]));
  return (j.data.rows || []).filter(x => /^\d{4}-\d\d-\d\d/.test(x.tanggal)).map(x => dariMc(x, audit));
}
function rentang() {
  const h = hariIni(), b = h.slice(0, 7);
  if (S.per === 'hari') return [h, h];
  if (S.per === 'minggu') return [geser(h, -6), h];
  if (S.per === 'lalu') { const a = geser(b + '-01', -1); return [a.slice(0, 7) + '-01', a]; }
  if (S.per === 'tahun') return [h.slice(0, 4) + '-01-01', h.slice(0, 4) + '-12-31'];
  if (S.per === 'pilih') return [S.dari, S.sampai];
  return [b + '-01', akhirBulan(b)];
}
const rentangCek = () => [geser(hariIni(), -60), geser(hariIni(), 60)];

async function muat(diam) {
  const no = ++JALAN, cek = rentangCek(), om = rentang(), galat = {};
  SIBUK = true; tandaSegar();
  const coba = async (k, f) => { try { return await f(); } catch (e) { console.error(k, e); galat[k] = e.message; return null; } };
  const tugas = [coba('Order manual', async () => Promise.all([rpc('keu_manual_daftar', { p_dari: cek[0], p_sampai: cek[1] }),
    AKU.finance ? rpc('keu_manual_daftar', { p_dari: om[0], p_sampai: om[1] }) : []]))];
  if (AKU.finance) tugas.push(
    coba('Mahyra', () => Promise.all([rpc('keu_mahyra', { p_dari: cek[0], p_sampai: cek[1] }), rpc('keu_mahyra', { p_dari: om[0], p_sampai: om[1] })])),
    coba('Mesin Cuci', muatMc));
  const [man, mah, mc] = await Promise.all(tugas);
  if (no !== JALAN) return;                       // periode sudah diganti lagi
  if (mc) MC = mc;
  const dalam = (o, r) => o.tanggal >= r[0] && o.tanggal <= r[1];
  const susun = (i, r, lama) => [
    ...(man ? man[i].map(dariManual) : lama.filter(o => o.src === 'manual' && dalam(o, r))),
    ...(mah ? mah[i].map(dariMahyra) : lama.filter(o => o.src === 'mahyra' && dalam(o, r))),
    ...(MC || []).filter(o => dalam(o, r))];
  const lamaTunggu = new Set(D.cek.filter(o => o.st === 'menunggu').map(kunci)), pernah = D.siap;
  D.cek = tandaiDobel(susun(0, cek, D.cek)); D.omzet = susun(1, om, D.omzet); D.galat = galat; D.siap = true;
  SIBUK = false;
  if (pernah && AKU.finance) {
    const baru = D.cek.filter(o => o.st === 'menunggu' && !lamaTunggu.has(kunci(o))).length;
    if (baru && diam) pesan(baru + ' order baru perlu dicek');
  }
  if (HAL !== 'buat' && HAL !== 'atur') gambar(); else { tandaSegar(); gambarMenu(); }
}
const kunci = o => o.src + ':' + o.id;
function tandaiDobel(a) {
  const m = new Map();
  for (const o of a) if (o.st !== 'batal') {
    const k = [o.bisnis, o.tanggal, o.total, o.nama.trim().toLowerCase()].join('|');
    m.has(k) ? m.get(k).push(o) : m.set(k, [o]);
  }
  for (const g of m.values()) if (g.length > 1 && g.some(o => o.src === 'manual')) g.forEach(o => o.dobel = g.filter(x => x !== o).map(x => x.nomor).join(', '));
  return a;
}
const tandaSegar = () => { const b = $('#segar'); if (b) b.classList.toggle('jalan', SIBUK); };

/* ---------- rangka ---------- */
function menu() {
  return [AKU.finance && ['omzet', 'Omzet'], AKU.finance && ['cek', 'Cek Bayar'], AKU.admin && ['buat', 'Buat Order'],
    AKU.admin && ['manual', 'Order Manual'], ['atur', AKU.pemilik ? 'Pengaturan' : 'Akun']].filter(Boolean);
}
const JUDUL = { omzet: 'Omzet', cek: 'Cek Pembayaran', buat: 'Buat Order', manual: 'Order Manual', atur: 'Pengaturan' };
function gambarMenu() {
  const n = D.cek.filter(o => o.st === 'menunggu').length, t = D.cek.filter(o => o.src === 'manual' && o.st === 'ditolak').length;
  const isi = menu().map(([k, l]) => {
    const j = k === 'cek' ? n : k === 'manual' ? t : 0;
    return `<button data-hal="${k}" ${HAL === k ? 'aria-current="page"' : ''}>${ik(k)}<span>${l}</span>${j ? `<span class="lencana">${j > 99 ? '99+' : j}</span>` : ''}</button>`;
  }).join('');
  $('.bawah').innerHTML = isi;
  $('.samping').innerHTML = `<div class="merek"><img src="icon-192.png" alt=""><span>KLINHOME INDONESIA<small>Keuangan</small></span></div>${isi}<a class="balik" href="../agenda/">${ik('balik')}<span>Kembali ke Agenda</span></a><div class="akun">${esc(AKU.nama)}</div>`;
}
function buka(hal) {
  if (!menu().some(m => m[0] === hal)) hal = menu()[0][0];
  if (HAL !== hal) { S.q = ''; S.bisnis = ''; S.pilih = null; }
  HAL = hal; if (location.hash !== '#' + hal) history.replaceState(null, '', '#' + hal);
  gambar(); scrollTo(0, 0);
}
function gambar() {
  if (!$('.rangka')) $('#akar').innerHTML = `<div class="rangka"><nav class="samping" aria-label="Menu"></nav><div>
    <header class="kepala"><div class="isi"><a class="bulat keagenda" href="../agenda/" aria-label="Kembali ke Agenda">${ik('balik')}</a><div class="judul"><b>KLINHOME INDONESIA</b><h1></h1></div><button class="bulat" id="segar" aria-label="Muat ulang data">${ik('segar')}</button></div></header><main></main></div></div>
    <nav class="bawah" aria-label="Menu"></nav>`;
  $('.kepala h1').textContent = HAL === 'buat' && S.form?.id ? 'Ubah Order' : HAL === 'atur' && !AKU.pemilik ? 'Akun' : JUDUL[HAL];
  gambarMenu(); tandaSegar();
  const f = document.activeElement, id = f && f.id, pos = id === 'cari' ? f.selectionStart : 0;
  ({ omzet: halOmzet, cek: halCek, buat: halBuat, manual: halManual, atur: halAtur })[HAL]();
  if (id === 'cari' && $('#cari')) { $('#cari').focus(); $('#cari').setSelectionRange(pos, pos); }
}
const bannerGalat = () => Object.entries(D.galat).map(([k, v]) =>
  `<div class="galat" role="alert">Data ${esc(k)} gagal dimuat${HAL === 'omzet' ? ', jadi omzet di bawah belum lengkap' : ''}. ${esc(v)}</div>`).join('');
const memuat = '<div class="tunggu"><i class="putar"></i>Mengambil data order…</div>';

/* ---------- OMZET ---------- */
const PER = [['hari', 'Hari ini'], ['minggu', '7 hari'], ['bulan', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['tahun', 'Tahun ini'], ['pilih', 'Pilih tanggal']];
function halOmzet() {
  if (!D.siap) return $('main').innerHTML = memuat;
  const [dari, sampai] = rentang();
  const sah = D.omzet.filter(o => o.st === 'disetujui' || o.st === 'menunggu' || o.st === 'belum');
  const pakai = S.dasar === 'disetujui' ? sah.filter(o => o.st === 'disetujui') : sah;
  const total = jumlah(pakai), tunggu = sah.filter(o => o.st === 'menunggu'), belum = sah.filter(o => o.st === 'belum');
  const daftar = AKU.bisnis.filter(b => b.aktif || pakai.some(o => o.bisnis === b.id));
  const kartu = daftar.map(b => {
    const a = pakai.filter(o => o.bisnis === b.id), n = jumlah(a), ps = total ? n / total * 100 : 0;
    const semua = sah.filter(o => o.bisnis === b.id), pecah = [];
    [...new Set(a.map(o => o.cabang).filter(Boolean))].sort().forEach(c => pecah.push([c, jumlah(a.filter(o => o.cabang === c))]));
    const man = a.filter(o => o.src === 'manual'); if (man.length && man.length < a.length) pecah.push(['Order manual', jumlah(man)]);
    const w = jumlah(semua.filter(o => o.st === 'menunggu'));
    return `<section class="kartu"><div class="nama"><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}<em class="angka">${Math.round(ps)}%</em></div>
      <div class="nilai angka">${rp(n)}</div><div class="batang"><i style="width:${ps}%;background:${warna(b.id)}"></i></div>
      <div class="rinci"><span>Order</span><b class="angka">${a.length}</b></div>
      ${pecah.map(([k, v]) => `<div class="rinci"><span>${esc(k)}</span><b class="angka">${rp(v)}</b></div>`).join('')}
      ${S.dasar === 'disetujui' && w ? `<div class="rinci"><span>Menunggu dicek</span><b class="angka">${rp(w)}</b></div>` : ''}</section>`;
  }).join('');
  $('main').innerHTML = bannerGalat() + `
    <div class="chip-b" role="group" aria-label="Periode">${PER.map(([k, l]) => `<button class="chip" data-per="${k}" aria-pressed="${S.per === k}">${l}</button>`).join('')}</div>
    <section class="hero"><div class="saklar"><button data-dasar="disetujui" aria-pressed="${S.dasar === 'disetujui'}">Sudah disetujui</button><button data-dasar="semua" aria-pressed="${S.dasar === 'semua'}">Semua order</button></div>
      <div>Omzet total · ${dari === sampai ? tgl(dari) : tgl(dari, { day: 'numeric', month: 'short' }) + ' – ' + tgl(sampai)}</div><div class="besar angka">${rp(total)}</div>
      <div class="trio angka"><div><span>Order</span><b>${pakai.length}</b></div><div><span>Menunggu dicek</span><b>${rp(jumlah(tunggu))}</b></div><div><span>Belum ada bukti</span><b>${rp(jumlah(belum))}</b></div></div></section>
    <div class="bisnis-g">${kartu}</div>
    <section class="kartu"><h2>Omzet per ${sampai > geser(dari, 62) ? 'bulan' : 'hari'}</h2><div id="grafik"></div></section>`;
  grafik($('#grafik'), pakai, daftar, dari, sampai);
}
function grafik(el, a, daftar, dari, sampai) {
  const bulanan = sampai > geser(dari, 62), kol = [];
  if (bulanan) { for (let b = dari.slice(0, 7); b <= sampai.slice(0, 7); b = geser(b + '-01', 32).slice(0, 7)) kol.push(b); }
  else for (let h = dari; h <= sampai; h = geser(h, 1)) kol.push(h);
  if (!a.length) return el.innerHTML = '<div class="kosong"><b>Belum ada omzet</b>Belum ada order yang cocok di periode ini.</div>';
  const isi = new Map(kol.map(k => [k, {}]));
  for (const o of a) { const s = isi.get(bulanan ? o.tanggal.slice(0, 7) : o.tanggal); if (s) s[o.bisnis] = (s[o.bisnis] || 0) + o.total; }
  const seri = daftar.filter(b => a.some(o => o.bisnis === b.id));
  const jml = s => Object.values(s).reduce((x, y) => x + y, 0), maks = Math.max(...[...isi.values()].map(jml));
  const p10 = 10 ** Math.floor(Math.log10(maks / 3)), langkah = [1, 2, 2.5, 5, 10].map(x => x * p10).find(x => x * 3 >= maks), atas = langkah * Math.ceil(maks / langkah);
  const W = Math.max(280, el.clientWidth), H = 220, L = 50, B = 24, T = 12, lk = (W - L) / kol.length, tb = Math.max(3, Math.min(24, lk * .66)), y = v => T + (H - T - B) * (1 - v / atas);
  const nama = k => bulanan ? tgl(k + '-01', { month: 'short' }) : tgl(k, { day: 'numeric' });
  const lompat = Math.ceil(kol.length / Math.floor((W - L) / (bulanan ? 38 : 26)));
  let g = '';
  for (let v = 0; v <= atas + 1; v += langkah) g += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#DCE6EB"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v ? rpPendek(v) : 0}</text>`;
  kol.forEach((k, i) => {
    const s = isi.get(k), x = L + lk * i + (lk - tb) / 2, ada = seri.filter(b => s[b.id]); let dasar = 0, bt = '';
    ada.forEach((b, n) => {
      const y1 = y(dasar), y0 = y(dasar + s[b.id]); dasar += s[b.id];
      const ujung = n === ada.length - 1, t = Math.max(1, y1 - y0 - (n ? 2 : 0)), r = ujung ? Math.min(4, tb / 2, t) : 0, yy = y1 - (n ? 2 : 0) - t;
      bt += `<path fill="${warna(b.id)}" d="M${x} ${yy + t}V${yy + r}q0 ${-r} ${r} ${-r}h${tb - 2 * r}q${r} 0 ${r} ${r}V${yy + t}z"/>`;
    });
    g += `<g class="kolom" tabindex="${ada.length ? 0 : -1}" data-i="${i}" aria-label="${esc((bulanan ? tgl(k + '-01', { month: 'long', year: 'numeric' }) : tgl(k)) + ': ' + rp(jml(s)))}"><rect class="sorot" x="${L + lk * i}" y="${T}" width="${lk}" height="${H - T - B}" fill="transparent"/>${bt}</g>`;
    if (i % lompat === 0) g += `<text x="${x + tb / 2}" y="${H - 6}" text-anchor="middle">${nama(k)}</text>`;
  });
  const baris = kol.filter(k => jml(isi.get(k)));
  el.innerHTML = (seri.length > 1 ? `<div class="legenda">${seri.map(b => `<span><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}</span>`).join('')}</div>` : '') +
    `<div class="grafik"><svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="Grafik omzet">${g}</svg><div class="tip" hidden></div></div>
    <details><summary>Lihat tabel</summary><div style="overflow-x:auto"><table class="tabel angka"><thead><tr><th>${bulanan ? 'Bulan' : 'Tanggal'}</th>${seri.map(b => `<th style="padding-left:14px">${esc(b.nama)}</th>`).join('')}<th style="padding-left:14px">Total</th></tr></thead><tbody>
    ${baris.map(k => `<tr><td>${bulanan ? tgl(k + '-01', { month: 'short', year: 'numeric' }) : tgl(k, { day: 'numeric', month: 'short' })}</td>${seri.map(b => `<td>${koma(isi.get(k)[b.id] || 0)}</td>`).join('')}<td>${koma(jml(isi.get(k)))}</td></tr>`).join('')}
    <tr><td>Total</td>${seri.map(b => `<td>${koma(jumlah(a.filter(o => o.bisnis === b.id)))}</td>`).join('')}<td>${koma(jumlah(a))}</td></tr></tbody></table></div></details>`;
  const tip = $('.tip', el);
  const lihat = e => {
    const c = e.target.closest('.kolom'); if (!c) return tip.hidden = true;
    const i = +c.dataset.i, k = kol[i], s = isi.get(k); if (!jml(s)) return tip.hidden = true;
    tip.innerHTML = `<b>${bulanan ? tgl(k + '-01', { month: 'long', year: 'numeric' }) : tgl(k)}</b>${seri.filter(b => s[b.id]).map(b => `<div><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}<b class="angka">${rp(s[b.id])}</b></div>`).join('')}<div>Total<b class="angka">${rp(jml(s))}</b></div>`;
    tip.hidden = false; const w = tip.offsetWidth, x = L + lk * (i + .5);
    tip.style.left = Math.max(0, Math.min(W - w, x > W / 2 ? x - w - 14 : x + 14)) + 'px'; tip.style.top = '8px';
  };
  const sv = $('svg', el); sv.addEventListener('pointermove', lihat); sv.addEventListener('pointerdown', lihat); sv.addEventListener('focusin', lihat);
  sv.addEventListener('pointerleave', () => tip.hidden = true); sv.addEventListener('focusout', () => tip.hidden = true);
}

/* ---------- daftar order ---------- */
const cocok = o => !S.q || [o.nomor, o.nama, o.wa, o.layanan, o.total, o.cabang].join(' ').toLowerCase().includes(S.q.toLowerCase());
const urut = a => a.sort((x, y) => y.tanggal.localeCompare(x.tanggal) || String(y.jam || '').localeCompare(String(x.jam || '')) || String(y.nomor).localeCompare(String(x.nomor)));
const kartuOrder = o => `<button class="order" data-order="${esc(kunci(o))}" aria-current="${S.pilih === kunci(o)}">
  <span class="n">${esc(o.nama)}</span><span class="h angka">${rp(o.total)}</span>
  <span class="k">${esc((o.layanan || '').split('\n').join(', '))}</span>
  <span class="k">${tgl(o.tanggal)} · ${esc(o.nomor)}</span>
  <span class="t"><span class="tag"><i class="titik" style="background:${warna(o.bisnis)}"></i>${esc(bisnis(o.bisnis).nama)}${o.cabang ? ' ' + esc(o.cabang) : ''}</span><span class="tag ${o.st}">${ST[o.st]}</span>
  ${o.src === 'manual' && HAL === 'cek' ? '<span class="tag">Manual</span>' : ''}${o.metode !== 'Transfer' ? `<span class="tag">${esc(o.metode)}</span>` : ''}${o.berubah ? '<span class="tag awas">Berubah setelah dicek</span>' : ''}${o.dobel ? '<span class="tag awas">Mungkin dobel</span>' : ''}</span></button>`;
const chipSt = (a, k, aktif) => [...(k ? [] : [['', 'Semua']]), ...Object.entries(ST).filter(([s]) => s !== 'batal'), ...(k ? [['', 'Semua']] : [])]
  .map(([s, l]) => `<button class="chip" data-st="${s}" aria-pressed="${aktif === s}">${l}<b class="angka">${s ? a.filter(o => o.st === s).length : a.length}</b></button>`).join('');

function daftarCek() {
  const dasar = D.cek.filter(o => (!S.bisnis || o.bisnis === S.bisnis) && cocok(o));
  return { dasar, tampil: urut(dasar.filter(o => !S.st || o.st === S.st)) };
}
function halCek() {
  if (!D.siap) return $('main').innerHTML = memuat;
  const { dasar, tampil } = daftarCek();
  const po = D.cek.find(o => kunci(o) === S.pilih);
  $('main').innerHTML = bannerGalat() + `<div class="alat"><input class="cari" id="cari" type="search" placeholder="Cari nama, nomor order, nominal" aria-label="Cari order" value="${esc(S.q)}">
    <div class="chip-b" role="group" aria-label="Status">${chipSt(dasar, 1, S.st)}</div>
    <div class="chip-b" role="group" aria-label="Bisnis"><button class="chip" data-bisnis="" aria-pressed="${!S.bisnis}">Semua bisnis</button>${AKU.bisnis.filter(b => b.aktif || D.cek.some(o => o.bisnis === b.id)).map(b => `<button class="chip" data-bisnis="${esc(b.id)}" aria-pressed="${S.bisnis === b.id}"><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}</button>`).join('')}</div></div>
    <div class="dua-panel"><div class="daftar">${tampil.slice(0, 200).map(kartuOrder).join('') || kosong(S.st === 'menunggu' && !S.q ? 'Semua sudah dicek' : 'Tidak ada order', S.st === 'menunggu' && !S.q ? 'Order dengan bukti baru akan muncul di sini.' : 'Coba ubah status, bisnis, atau pencarian.')}
    ${tampil.length > 200 ? `<p class="pudar">Menampilkan 200 dari ${tampil.length} order. Persempit lewat pencarian.</p>` : ''}<p class="pudar" style="text-align:center">Order 60 hari terakhir dan yang akan datang</p></div>
    <aside class="panel" aria-label="Rincian order">${po ? '' : kosong('Pilih order', 'Rincian dan bukti transfer tampil di sini.')}</aside></div>`;
  if (lebar() && po) isiRincian($('.panel'), po);
}
const kosong = (a, b) => `<div class="kosong"><b>${a}</b>${b}</div>`;

function halManual() {
  if (!D.siap) return $('main').innerHTML = memuat;
  const a = D.cek.filter(o => o.src === 'manual' && cocok(o)), t = urut(a.filter(o => !S.stManual || o.st === S.stManual));
  $('main').innerHTML = bannerGalat() + `<div class="alat"><input class="cari" id="cari" type="search" placeholder="Cari nama, nomor order, nominal" aria-label="Cari order" value="${esc(S.q)}">
    <div class="chip-b" role="group" aria-label="Status">${chipSt(a, 0, S.stManual)}</div></div>
    <div class="daftar" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))">${t.map(kartuOrder).join('')}</div>${t.length ? '' : kosong('Belum ada order', 'Order yang dicatat lewat Buat Order tampil di sini.')}`;
}

/* ---------- rincian + bukti ---------- */
function isiRincian(wadah, o) {
  const fin = HAL === 'cek' && AKU.finance, tanpa = !o.adaBukti && o.metode !== 'Tunai';
  const wa = nomorWa(o.wa), baris = [
    ['Bisnis', bisnis(o.bisnis).nama + (o.cabang ? ' · ' + o.cabang : '')], ['Layanan', o.layanan], ['Tanggal', tgl(o.tanggal, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (o.jam ? ' · ' + o.jam : '')],
    ['WhatsApp', o.wa, wa.length > 8 ? `<a href="https://wa.me/${wa}" target="_blank" rel="noopener">${esc(o.wa)}</a>` : ''], ['Alamat', o.alamat], ['Petugas', o.petugas], ['Dicatat oleh', o.admin], ['Catatan', o.catatan]];
  let kaki = '';
  if (fin) {
    if (o.st === 'menunggu') kaki = `<button class="tbl garis m" data-aksi="tolak">Tolak</button><button class="tbl hijau lebih" data-aksi="setuju" ${tanpa && o.src !== 'mahyra' ? 'disabled' : ''}>Setujui</button>`;
    else if (o.st === 'belum') kaki = '<button class="tbl garis m" data-aksi="tolak">Tolak</button><button class="tbl hijau lebih" disabled>Menunggu bukti</button>';
    else if (o.st !== 'batal') kaki = `<button class="tbl garis" data-aksi="ulang">Batalkan keputusan</button>${o.st === 'ditolak' && !tanpa ? '<button class="tbl hijau" data-aksi="setuju">Setujui</button>' : ''}`;
  } else if (AKU.admin && o.src === 'manual' && !['disetujui', 'batal'].includes(o.st))
    kaki = '<button class="tbl garis m" data-aksi="batal">Batalkan order</button><button class="tbl lebih" data-aksi="ubah">Ubah / unggah bukti</button>';
  wadah.innerHTML = `<header><div><span class="pudar angka">${esc(o.nomor)}</span><h2>${esc(o.nama)}</h2></div><span class="tag ${o.st}" style="margin-top:9px">${ST[o.st]}</span><button class="tutup" data-tutup aria-label="Tutup">${ik('x', 20)}</button></header>
    <div class="gulir">
      <div class="nominal"><b class="angka">${rp(o.total)}</b><span>${esc(o.metode)}${o.rekening && o.rekening !== o.metode ? '<br>' + esc(o.rekening) : ''}</span></div>
      ${o.berubah ? `<div class="galat awas">Nominal atau bukti berubah setelah ${o.berubah.keputusan} ${esc(o.berubah.oleh || '')}. Nominal waktu itu ${rp(o.berubah.nominal)}. Cek ulang.</div>` : ''}
      ${o.dobel ? `<div class="galat awas">Mirip dengan ${esc(o.dobel)}: nama, tanggal, dan nominalnya sama.</div>` : ''}
      ${o.st === 'ditolak' ? `<div class="galat">Ditolak${o.oleh ? ' ' + esc(o.oleh) : ''}: ${esc(o.alasan || '-')}</div>` : ''}
      <div class="bukti"><p>${o.adaBukti ? 'Memuat bukti…' : o.metode === 'Tunai' ? 'Pembayaran tunai, tidak ada bukti transfer' : 'Belum ada bukti transfer'}</p></div>
      <dl class="data">${baris.filter(b => b[1]).map(([k, v, h]) => `<dt>${k}</dt><dd>${h || esc(v)}</dd>`).join('')}${o.st === 'disetujui' ? `<dt>Disetujui</dt><dd>${esc(o.oleh || 'finance')}${o.kapan ? ', ' + waktu(o.kapan) : ''}</dd>` : ''}</dl>
    </div>${kaki ? `<div class="kaki">${kaki}</div>` : ''}`;
  if (o.adaBukti) tampilBukti($('.bukti', wadah), o);
  wadah.onclick = e => { const b = e.target.closest('[data-aksi]'); if (b) aksi(b.dataset.aksi, o, b); };
}
async function tampilBukti(el, o) {
  try {
    let src;
    if (o.src === 'mc') {
      const m = o.bukti.match(/\/d\/([-\w]{20,})/) || o.bukti.match(/[?&]id=([-\w]{20,})/);
      src = m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600` : o.bukti;
    } else {
      const k = kunci(o) + (o.diubah || o.kapan || '');
      if (!BUKTI.has(k)) BUKTI.set(k, await rpc(o.src === 'mahyra' ? 'keu_bukti_mahyra' : 'keu_bukti_manual', { p_id: o.id }));
      src = BUKTI.get(k);
    }
    if (!/^(data:image\/|https:\/\/)/i.test(src || '')) throw 0;
    const img = new Image(); img.alt = 'Bukti pembayaran ' + o.nama;
    img.onload = () => { const b = document.createElement('button'); b.className = 'bukti'; b.setAttribute('aria-label', 'Perbesar bukti'); b.append(img); b.onclick = () => zoom(src); el.replaceWith(b); };
    img.onerror = () => el.innerHTML = /^https:/.test(o.bukti || '') ? `<p><a href="${esc(o.bukti)}" target="_blank" rel="noopener">Buka bukti di Google Drive</a></p>` : '<p>Gambar bukti rusak</p>';
    img.src = src;
  } catch (e) { el.innerHTML = `<p>Bukti gagal dimuat. ${esc(e.message || '')}</p>`; }
}
function zoom(src) {
  const z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = `<button class="tutup" aria-label="Tutup">${ik('x', 20)}</button>`;
  const i = new Image(); i.src = src; i.alt = 'Bukti pembayaran'; z.append(i); z.onclick = () => z.remove(); document.body.append(z); $('.tutup', z).focus();
}
function lembar(isi) {
  $('#lapis').innerHTML = '<div class="tirai"><div class="lembar" role="dialog" aria-modal="true"></div></div>';
  document.documentElement.classList.add('kunci'); const l = $('.lembar'); isi(l); return l;
}
function tutup() { $('#lapis').innerHTML = ''; document.documentElement.classList.remove('kunci'); }
function bukaOrder(k) {
  S.pilih = k; const o = D.cek.find(x => kunci(x) === k); if (!o) return;
  if (HAL === 'cek' && lebar()) return halCek();
  lembar(l => isiRincian(l, o));
}
/* Kotak tanya. isian=true meminta teks. Mengembalikan null bila batal. */
function tanya({ judul, teks, tombol, merah, isian }) {
  return new Promise(ok => {
    const t = document.createElement('div'); t.className = 'tirai'; t.style.zIndex = 50;
    t.innerHTML = `<form class="lembar" role="dialog" aria-modal="true"><header><div><h2>${esc(judul)}</h2></div></header><div class="gulir">${teks ? `<p style="margin-bottom:12px">${esc(teks)}</p>` : ''}
      ${isian ? `<label class="isian"><span>Alasan</span><textarea required placeholder="Contoh: nominal transfer Rp 150.000, kurang Rp 25.000"></textarea></label>` : ''}</div>
      <div class="kaki"><button type="button" class="tbl garis">Kembali</button><button class="tbl ${merah ? 'merah' : ''} lebih">${esc(tombol)}</button></div></form>`;
    const selesai = v => { t.remove(); ok(v); };
    $('.garis', t).onclick = () => selesai(null);
    $('form', t).onsubmit = e => { e.preventDefault(); const v = isian ? $('textarea', t).value.trim() : true; if (v) selesai(v); };
    document.body.append(t); ($('textarea', t) || $('.lebih', t)).focus();
  });
}
async function aksi(apa, o, b) {
  if (apa === 'ubah') { tutup(); S.form = { ...o, baru: false }; return buka('buat'); }
  let catatan = null;
  if (apa === 'tolak' && !(catatan = await tanya({ judul: 'Tolak pembayaran', teks: o.nama + ' · ' + rp(o.total), tombol: 'Tolak', merah: 1, isian: 1 }))) return;
  if (apa === 'batal' && !await tanya({ judul: 'Batalkan order ini?', teks: `${o.nomor} atas nama ${o.nama} tidak akan dihitung lagi.`, tombol: 'Batalkan order', merah: 1 })) return;
  if (apa === 'ulang' && !await tanya({ judul: 'Batalkan keputusan?', teks: 'Order kembali ke Perlu dicek' + (o.st === 'disetujui' ? ' dan keluar dari omzet disetujui.' : '.'), tombol: 'Batalkan keputusan' })) return;
  b.disabled = true;
  try {
    if (apa === 'batal') await rpc('keu_manual_batal', { p_id: o.id });
    else {
      const p = { setuju: 'disetujui', tolak: 'ditolak', ulang: 'belum' }[apa];
      if (o.src === 'mahyra') await rpc('keu_putus_mahyra', { p_id: o.id, p_keputusan: p, p_nominal: o.total, p_catatan: catatan });
      else if (o.src === 'mc') await rpc('keu_putus_mc', { p_ref: o.id, p_keputusan: p, p_nominal: o.total, p_bukti: o.bukti, p_catatan: catatan });
      else await rpc('keu_putus_manual', { p_id: o.id, p_keputusan: p, p_diubah: o.diubah, p_catatan: catatan });
    }
  } catch (e) { b.disabled = false; pesan(e.message, 1); if (/diubah/.test(e.message)) { tutup(); muat(); } return; }
  // lanjut ke order berikutnya yang perlu dicek
  let lanjut = null;
  if (HAL === 'cek' && (apa === 'setuju' || apa === 'tolak') && S.st === 'menunggu') {
    const a = daftarCek().tampil, i = a.findIndex(x => kunci(x) === kunci(o)); lanjut = a[i + 1] || a[i - 1] || null;
  }
  tutup(); S.pilih = lanjut && kunci(lanjut);
  pesan({ setuju: 'Disetujui dan masuk omzet', tolak: 'Pembayaran ditolak', ulang: 'Keputusan dibatalkan', batal: 'Order dibatalkan' }[apa]);
  await muat();
  if (lanjut && !lebar() && HAL === 'cek') bukaOrder(kunci(lanjut));
}

/* ---------- BUAT ORDER ---------- */
const REK = ['BCA', 'Mandiri'];
function halBuat() {
  const f = S.form || (S.form = { baru: true, bisnis: '', tanggal: hariIni(), metode: 'Transfer', rekening: 'BCA' });
  const aktif = AKU.bisnis.filter(b => b.aktif || b.id === f.bisnis);
  $('main').innerHTML = `<form class="form" novalidate>
    ${f.st === 'ditolak' ? `<div class="galat">Ditolak finance: ${esc(f.alasan)}</div>` : ''}
    <div class="isian" style="margin-bottom:0"><span>Untuk bisnis</span></div><div class="pilih-b" role="group" aria-label="Untuk bisnis">${aktif.map(b => `<button type="button" data-fb="${esc(b.id)}" aria-pressed="${f.bisnis === b.id}"><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}</button>`).join('')}</div>
    <div class="galat awas" id="infoB" hidden></div>
    <label class="isian"><span>Nama pelanggan</span><input name="nama" autocomplete="off" value="${esc(f.nama)}"></label>
    <div class="dua"><label class="isian"><span>No. WhatsApp</span><input name="wa" type="tel" autocomplete="off" value="${esc(f.wa)}"></label>
    <label class="isian"><span>Tanggal order</span><input name="tanggal" type="date" value="${esc(f.tanggal)}"></label></div>
    <label class="isian"><span>Layanan / barang</span><input name="layanan" autocomplete="off" value="${esc(f.layanan)}"></label>
    <label class="isian"><span>Total (Rp)</span><input name="total" class="angka" inputmode="numeric" autocomplete="off" value="${f.total ? f.total.toLocaleString('id-ID') : ''}"></label>
    <div class="isian" style="margin-bottom:0"><span>Pembayaran</span></div><div class="segmen" role="group" aria-label="Pembayaran">${['Transfer', 'QRIS', 'Tunai'].map(m => `<button type="button" data-fm="${m}" aria-pressed="${f.metode === m}">${m}</button>`).join('')}</div>
    <label class="isian" id="barRek" ${f.metode === 'Transfer' ? '' : 'hidden'}><span>Masuk ke rekening</span><select name="rekening">${REK.map(r => `<option ${f.rekening === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
    <div class="isian" style="margin-bottom:0"><span id="lblBukti"></span></div><label class="unggah"><input type="file" accept="image/*" name="berkas"><span id="pratinjau"></span></label>
    <label class="isian"><span>Catatan</span><textarea name="catatan">${esc(f.catatan)}</textarea></label>
    <button class="tbl penuh" id="simpan">${f.id ? 'Simpan perubahan' : 'Simpan order'}</button>
    ${f.id ? '<button type="button" class="tbl garis penuh" id="urung" style="margin-top:10px">Tidak jadi mengubah</button>' : ''}</form>`;
  const F = $('.form'), info = () => {
    const i = $('#infoB'), t = { mahyra: 'Hanya untuk order yang tidak dicatat di ERP Mahyra. Order di ERP sudah masuk finance otomatis.', mc: 'Hanya untuk order yang tidak dicatat di aplikasi MC. Order di aplikasi MC sudah masuk finance otomatis.' }[f.bisnis];
    i.hidden = !t; i.textContent = t || ''; $('#lblBukti').textContent = f.metode === 'Tunai' ? 'Bukti (boleh kosong)' : 'Bukti pembayaran';
  }, gambarBukti = src => { const p = $('#pratinjau'); p.textContent = src ? '' : 'Pilih foto bukti'; if (src) { const i = new Image(); i.src = src; i.alt = 'Bukti pembayaran, ketuk untuk mengganti'; p.append(i); } };
  info(); gambarBukti(f.buktiBaru);
  if (!f.buktiBaru && f.adaBukti) rpc('keu_bukti_manual', { p_id: f.id }).then(b => { if (S.form === f && !f.buktiBaru) gambarBukti(b); }).catch(() => $('#pratinjau').textContent = 'Bukti sudah ada. Ketuk untuk mengganti');
  F.oninput = e => {
    const n = e.target.name; if (!n || n === 'berkas') return;
    if (n === 'total') { f.total = angka(e.target.value); e.target.value = f.total ? f.total.toLocaleString('id-ID') : ''; } else f[n] = e.target.value;
  };
  F.onclick = e => {
    const b = e.target.closest('[data-fb],[data-fm]'); if (!b) return;
    if (b.dataset.fb) { f.bisnis = b.dataset.fb; F.querySelectorAll('[data-fb]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else { f.metode = b.dataset.fm; F.querySelectorAll('[data-fm]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#barRek').hidden = f.metode !== 'Transfer'; }
    info();
  };
  F.berkas.onchange = async e => { const b = e.target.files[0]; if (!b) return; try { f.buktiBaru = await kecilkan(b); if (S.form === f) gambarBukti(f.buktiBaru); } catch (_) { pesan('File itu bukan gambar yang bisa dibaca', 1); } };
  if (f.id) $('#urung').onclick = () => { S.form = null; buka('manual'); };
  F.onsubmit = e => { e.preventDefault(); simpanOrder(f); };
}
function kecilkan(file) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(file), i = new Image();
    i.onload = () => { const k = Math.min(1, 1400 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .72)); };
    i.onerror = () => { URL.revokeObjectURL(u); no(); }; i.src = u;
  });
}
async function simpanOrder(f, abaikan) {
  const F = $('.form'), kurang = (t, n) => { pesan(t, 1); if (n) F[n].focus(); };
  if (!f.bisnis) return kurang('Pilih bisnisnya dulu');
  if (!(f.nama || '').trim()) return kurang('Isi nama pelanggan', 'nama');
  if (!f.tanggal) return kurang('Isi tanggal order', 'tanggal');
  if (!(f.layanan || '').trim()) return kurang('Isi layanan atau barangnya', 'layanan');
  if (!f.total) return kurang('Isi totalnya', 'total');
  const b = $('#simpan'), l = b.textContent; b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    const d = { id: f.id || '', bisnis_id: f.bisnis, tanggal: f.tanggal, nama: f.nama, wa: f.wa || '', layanan: f.layanan, total: f.total, metode: f.metode, rekening: f.metode === 'Transfer' ? f.rekening || 'BCA' : '', catatan: f.catatan || '', abaikan_dobel: !!abaikan };
    if (f.buktiBaru) d.bukti = f.buktiBaru;
    const h = await rpc('keu_manual_simpan', { d });
    if (h.dobel) {
      b.disabled = false; b.textContent = l;
      if (await tanya({ judul: 'Order ini mungkin sudah ada', teks: `${h.dobel} punya nama, tanggal, dan total yang sama.`, tombol: 'Tetap simpan' })) return simpanOrder(f, true);
      return;
    }
    S.form = null; S.stManual = ''; pesan(h.nomor + ' tersimpan' + (f.buktiBaru || f.adaBukti || f.metode === 'Tunai' ? ' dan masuk ke finance' : '. Bukti belum ada'));
    buka('manual'); await muat();
  } catch (e) { pesan(e.message, 1); b.disabled = false; b.textContent = l; }
}

/* ---------- PENGATURAN ---------- */
async function halAtur() {
  $('main').innerHTML = `<div class="setelan">${AKU.pemilik ? `<section class="kartu"><h2>Bisnis</h2>${AKU.bisnis.map(b => `<div class="baris"><i class="titik" style="background:${warna(b.id)}"></i><div class="u"><b>${esc(b.nama)}</b>${b.aktif ? '' : ' <span class="tag">Nonaktif</span>'}</div>
      ${['mahyra', 'mc'].includes(b.id) ? '<span class="pudar">Otomatis + manual</span>' : `<label class="cek"><input type="checkbox" data-baktif="${esc(b.id)}" ${b.aktif ? 'checked' : ''}>Aktif</label>`}</div>`).join('')}
      <form id="fBisnis" style="display:flex;gap:10px;margin-top:12px"><input class="cari" name="nama" placeholder="Nama bisnis baru" aria-label="Nama bisnis baru" autocomplete="off"><button class="tbl">Tambah</button></form></section>
    <section class="kartu"><h2>Akses anggota Agenda</h2><div id="akses">${memuat}</div></section>` : ''}
    <section class="kartu"><div class="baris"><div><b>${esc(AKU.nama)}</b><div class="pudar">${[AKU.pemilik && 'Owner', !AKU.pemilik && AKU.finance && 'Finance', !AKU.pemilik && AKU.admin && 'Admin'].filter(Boolean).join(' · ')}</div></div></div>
    <button class="tbl merah penuh" id="keluar" style="margin-top:8px">Keluar</button></section></div>`;
  $('#keluar').onclick = async () => { await sb.auth.signOut({ scope: 'local' }); location.reload(); };
  if (!AKU.pemilik) return;
  const segarkan = async () => { AKU = await rpc('keu_profil'); if (HAL === 'atur') gambar(); };
  $('#fBisnis').onsubmit = async e => { e.preventDefault(); const n = e.target.nama.value.trim(); if (!n) return e.target.nama.focus(); try { await rpc('keu_bisnis_simpan', { p_id: null, p_nama: n, p_aktif: true }); pesan(n + ' ditambahkan'); await segarkan(); } catch (x) { pesan(x.message, 1); } };
  document.querySelectorAll('[data-baktif]').forEach(c => c.onchange = async () => { try { await rpc('keu_bisnis_simpan', { p_id: c.dataset.baktif, p_nama: bisnis(c.dataset.baktif).nama, p_aktif: c.checked }); await segarkan(); } catch (x) { c.checked = !c.checked; pesan(x.message, 1); } });
  const el = $('#akses');
  try {
    const a = await rpc('keu_akses_daftar'); if (!el.isConnected) return;
    el.innerHTML = a.map(k => `<div class="baris" data-k="${esc(k.id)}"><div><b>${esc(k.nama)}</b><div class="pudar">${esc(k.jabatan || '-')}${k.punya_akun ? '' : ' · belum punya akun login'}</div></div>${k.pemilik ? '<span class="tag">Owner, akses penuh</span>'
      : `<label class="cek"><input type="checkbox" name="finance" ${k.finance ? 'checked' : ''}>Finance</label><label class="cek"><input type="checkbox" name="admin" ${k.admin ? 'checked' : ''}>Admin</label>`}</div>`).join('');
    el.onchange = async e => { const r = e.target.closest('[data-k]'); try { await rpc('keu_akses_simpan', { p_email: r.dataset.k, p_finance: $('[name=finance]', r).checked, p_admin: $('[name=admin]', r).checked }); pesan('Akses disimpan'); } catch (x) { e.target.checked = !e.target.checked; pesan(x.message, 1); } };
  } catch (e) { el.innerHTML = `<div class="galat">${esc(e.message)}</div>`; }
}

/* ---------- pilih tanggal ---------- */
function pilihTanggal() {
  const [a, b] = rentang();
  lembar(l => {
    l.innerHTML = `<header><div><h2>Pilih tanggal</h2></div><button class="tutup" data-tutup aria-label="Tutup">${ik('x', 20)}</button></header><div class="gulir dua"><label class="isian"><span>Dari</span><input type="date" id="tA" value="${a}"></label><label class="isian"><span>Sampai</span><input type="date" id="tB" value="${b}"></label></div><div class="kaki"><button class="tbl" id="tOk">Tampilkan</button></div>`;
    $('#tOk').onclick = () => { let x = $('#tA').value, y = $('#tB').value; if (!x || !y) return pesan('Isi kedua tanggal', 1); if (x > y) [x, y] = [y, x]; S.per = 'pilih'; S.dari = x; S.sampai = y; tutup(); gantiPeriode(); };
  });
}
function gantiPeriode() { D.siap = false; gambar(); muat(); }

/* ---------- kejadian ---------- */
document.addEventListener('click', e => {
  const t = s => e.target.closest(s); let b;
  if (t('[data-tutup]') || e.target.matches('#lapis .tirai')) { tutup(); if (t('.panel')) { S.pilih = null; halCek(); } return; }
  if (b = t('[data-hal]')) { if (b.dataset.hal === 'buat' && S.form?.id) S.form = null; return buka(b.dataset.hal); }
  if (t('#segar')) return muat();
  if (b = t('[data-order]')) return bukaOrder(b.dataset.order);
  if (b = t('[data-per]')) { if (b.dataset.per === 'pilih') return pilihTanggal(); S.per = b.dataset.per; return gantiPeriode(); }
  if (b = t('[data-dasar]')) { S.dasar = b.dataset.dasar; return halOmzet(); }
  if (b = t('[data-st]')) { if (HAL === 'cek') { S.st = b.dataset.st; S.pilih = null; } else S.stManual = b.dataset.st; return gambar(); }
  if (b = t('[data-bisnis]')) { S.bisnis = b.dataset.bisnis; S.pilih = null; return gambar(); }
});
document.addEventListener('input', e => { if (e.target.id === 'cari') { S.q = e.target.value.trim(); gambar(); } });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const z = $('.zoom'), q = $('body>.tirai'); if (z) z.remove(); else if (q) $('.garis', q).click(); else tutup();
});
let lbr = innerWidth; addEventListener('resize', () => { if (AKU && innerWidth !== lbr) { lbr = innerWidth; if (HAL === 'omzet' || HAL === 'cek') gambar(); } });
addEventListener('hashchange', () => AKU && buka(location.hash.slice(1)));
const santai = () => AKU && !document.hidden && !SIBUK && !$('.tirai') && !$('.zoom') && document.activeElement?.id !== 'cari';
setInterval(() => { if (santai()) muat(true); }, 120000);
let tersembunyi = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) tersembunyi = Date.now(); else if (Date.now() - tersembunyi > 30000 && santai()) muat(true); });

/* ---------- masuk ---------- */
function halMasuk(galat) {
  $('#akar').innerHTML = `<div class="masuk"><form><img src="icon-192.png" alt=""><h1>KLINHOME INDONESIA</h1><p class="sub">Keuangan</p>${galat ? `<div class="galat" role="alert">${esc(galat)}</div>` : ''}
    <label class="isian"><span>Email akun Agenda</span><input name="email" type="email" autocomplete="username" required></label><label class="isian"><span>Kata sandi</span><input name="sandi" type="password" autocomplete="current-password" required></label>
    <button class="tbl penuh">Masuk</button><a class="tbl garis penuh" style="margin-top:10px" href="../agenda/">Buka Agenda</a></form></div>`;
  $('form').onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = $('.tbl', f); b.disabled = true; b.textContent = 'Memeriksa…';
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim().toLowerCase(), password: f.sandi.value });
    if (error) { const m = f.email.value; halMasuk(/fetch/i.test(error.message) ? 'Tidak ada koneksi internet' : 'Email atau kata sandi salah'); $('form').email.value = m; return; }
    mulai();
  };
}
async function mulai() {
  try {
    if (!sb) {
      const r = await fetch('../agenda/config.json', { cache: 'no-store' }).catch(() => null);
      if (!r || !r.ok) throw new Error('Tidak ada koneksi internet');
      const c = await r.json(); sb = supabase.createClient(c.supabaseUrl, c.anonKey);
    }
    const { data: { session } } = await sb.auth.getSession(); if (!session) return halMasuk();
    const p = await rpc('keu_profil');
    if (!p || !(p.finance || p.admin)) return halTanpaAkses('Akun ini belum diberi akses Finance atau Admin. Minta owner mengaktifkannya di Pengaturan.');
    AKU = p; buka(location.hash.slice(1)); muat();
  } catch (e) { halTanpaAkses(e.message); }
}
function halTanpaAkses(t) {
  $('#akar').innerHTML = `<div class="masuk"><form><h1>Belum bisa dibuka</h1><div class="galat">${esc(t)}</div><button class="tbl penuh">Coba lagi</button><button type="button" class="tbl garis penuh" style="margin-top:10px">Ganti akun</button></form></div>`;
  $('form').onsubmit = e => { e.preventDefault(); location.reload(); };
  $('.garis').onclick = async () => { await sb.auth.signOut({ scope: 'local' }); halMasuk(); };
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
mulai();
