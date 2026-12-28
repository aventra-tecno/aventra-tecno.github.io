// Aventra Leads · Funnel & Target (v1.3.0)
// Rumus inti:  CPA = CPM ÷ (1000 × CTR × OCLP × Contact × Chat × Purchase)   (iklan ke website)
//              CPA = CPM ÷ (1000 × CTR × Chat × Purchase)                    (iklan CTWA)
import { KATA } from '../bidang.js';
import { api } from '../api.js';
import { esc, rp, num, range, metaDates, tzBeda, toast, icon, klikUnik, modal, $ } from '../ui.js';

// ---------- nilai awal & penjelasan ----------
export const DEF = {
  mode: 'web', harga: 135000, margin: 45, porsi: 60, budget: 100000, cpm: 25000,
  ctr: 1.2, oclp: 70, contact: 25, chat: 80, purchase: 25,
  wctr: 1.5, wchat: 60, wpurchase: 15,
};
const BIZ = [
  ['harga', 'Harga rata-rata order', 'Rp', 'Pakai rata-rata nilai closing, bukan harga termurah.'],
  ['margin', 'Margin kotor sebelum iklan', '%', 'Sisa setelah bagi hasil petugas, bahan, transport.'],
  ['porsi', 'Porsi laba untuk iklan', '%', '50–70%: sisanya laba bersih. 100% = impas.'],
  ['budget', 'Budget iklan per hari', 'Rp', 'Untuk perkiraan closing & laba per hari.'],
  ['cpm', 'Perkiraan CPM', 'Rp', 'Biaya per 1.000 tayangan. Jasa lokal Indonesia umumnya Rp15–35 rb.'],
];
const STEPS = {
  web: [
    ['ctr', 'CTR link', 'klik link ÷ impresi', '1–2%. Di bawah 0,8% = kreatif/hook tidak menarik.'],
    ['oclp', 'OCLP', 'landing page view ÷ klik link', '60–80%. Di bawah 50% = halaman lambat atau klik nyasar (Audience Network).'],
    ['contact', 'Contact', 'klik tombol WA ÷ landing page view', '15–30%. Halaman 1 tujuan dengan harga jelas bisa 25%+.'],
    ['chat', 'Chat masuk', 'chat tercatat ÷ klik WA', '70–90%. Sisanya batal kirim di WhatsApp.'],
    ['purchase', 'Purchase', 'closing ÷ chat', 'Umumnya 10–30%. Tergantung CS.'],
  ],
  ctwa: [
    ['wctr', 'CTR link', 'klik ÷ impresi', '1–2,5%. CTWA biasanya sedikit lebih tinggi dari iklan web.'],
    ['wchat', 'Chat dimulai', 'percakapan dimulai ÷ klik', '50–80%. Sisanya membuka WA tapi tidak mengirim pesan.'],
    ['wpurchase', 'Purchase', 'closing ÷ chat', '10–25%. Lebih rendah dari web karena chat CTWA lebih "iseng".'],
  ],
};


// ---------- penjelasan (titik merah → pop up) ----------
const INFO = {
  harga: ['Harga rata-rata order', '<p>Nilai rata-rata uang yang masuk dari <b>satu kali closing</b>.</p><p>Pakai rata-rata nilai closing sebenarnya (lihat menu Leads & Closing), bukan harga paket termurah. Kalau pelanggan sering ambil paket lebih besar, rata-ratanya lebih tinggi.</p><p class="muted">Contoh: 10 closing total Rp1.500.000 → isi Rp150.000.</p>'],
  margin: ['Margin kotor sebelum iklan', '<p>Persentase uang yang <b>tersisa untuk usaha</b> dari satu order, setelah dikurangi biaya langsung: bagi hasil petugas/terapis, bahan, transport. <b>Belum</b> dikurangi iklan.</p><p class="muted">Contoh: order Rp150.000, petugas Rp70.000, bahan & transport Rp20.000 → sisa Rp60.000 = margin 40%.</p>'],
  porsi: ['Porsi laba untuk iklan', '<p>Dari laba kotor per order, berapa persen yang <b>rela dipakai untuk iklan</b>. Sisanya menjadi laba bersih.</p><ul><li><b>50–70%</b>: wajar, masih ada laba bersih.</li><li><b>100%</b>: impas, iklan menghabiskan semua laba.</li><li>Di atas 100%: rugi per order (biasanya hanya untuk mengejar pelanggan langganan).</li></ul>'],
  budget: ['Budget iklan per hari', '<p>Total biaya iklan yang kamu pasang per hari di Ads Manager.</p><p>Dipakai untuk memperkirakan <b>berapa closing, omzet, dan laba bersih per hari</b> di kotak bawah Hasil & patokan.</p>'],
  cpm: ['Perkiraan CPM', '<p><b>CPM</b> = biaya untuk 1.000 kali iklan tampil. Lihat angkanya di Ads Manager (kolom CPM).</p><p>Jasa lokal di Indonesia umumnya Rp15.000–35.000. Makin sempit target audiens / makin ramai musimnya, makin mahal.</p><p class="muted">CPM menentukan seberapa murah iklanmu dilihat orang; rasio-rasio di bawahnya menentukan berapa yang akhirnya membeli.</p>'],
  ctr: ['CTR link', '<p>Dari 100 orang yang melihat iklan, berapa yang <b>mengklik link</b>. Rumus: klik link ÷ impresi.</p><p>Patokan umum <b>1–2%</b>. Di bawah 0,8% artinya gambar/video dan 3 detik pertama kurang menarik → uji 2–3 kreatif baru.</p>'],
  oclp: ['OCLP (landing page view)', '<p>Dari orang yang klik iklan, berapa yang <b>benar-benar sampai dan halamannya terbuka</b>. Rumus: landing page view ÷ klik link.</p><p>Patokan <b>60–80%</b>. Di bawah 50% biasanya halaman lambat dibuka di HP, atau banyak klik nyasar dari Audience Network.</p>'],
  contact: ['Contact (klik tombol WA)', '<p>Dari pengunjung landing page, berapa yang <b>menekan tombol WhatsApp</b>. Rumus: klik tombol WA ÷ landing page view.</p><p>Patokan <b>15–30%</b>. Kalau rendah: harga kurang jelas, testimoni kurang, atau tombol WA terlalu ke bawah.</p>'],
  chat: ['Chat masuk', '<p>Dari yang menekan tombol WA, berapa yang <b>benar-benar mengirim chat</b>. Rumus: chat tercatat ÷ klik WA.</p><p>Patokan <b>70–90%</b>. Sisanya batal kirim di WhatsApp, atau chat belum tercatat di Aventra.</p>'],
  purchase: ['Purchase (closing)', '<p>Dari chat yang masuk, berapa yang <b>closing / bayar</b>. Rumus: closing ÷ chat.</p><p>Patokan umum <b>10–30%</b>. Tahap ini paling ditentukan oleh CS: kecepatan balas, cara menjawab, follow up, dan ketersediaan jadwal/stok.</p>'],
  wctr: ['CTR link (CTWA)', '<p>Dari 100 orang yang melihat iklan Click-to-WhatsApp, berapa yang <b>mengklik</b>. Rumus: klik ÷ impresi.</p><p>Patokan <b>1–2,5%</b>, biasanya sedikit lebih tinggi dari iklan ke website.</p>'],
  wchat: ['Chat dimulai (CTWA)', '<p>Dari yang mengklik iklan, berapa yang <b>mengirim pesan pertama</b> di WhatsApp. Rumus: percakapan dimulai ÷ klik.</p><p>Patokan <b>50–80%</b>. Kalau rendah, perbaiki pesan sambutan / ice breaker di iklan.</p>'],
  wpurchase: ['Purchase (CTWA)', '<p>Dari chat yang dimulai, berapa yang <b>closing</b>. Rumus: closing ÷ chat.</p><p>Patokan <b>10–25%</b>, biasanya lebih rendah dari web karena chat CTWA lebih banyak yang sekadar iseng.</p>'],
  h_laba: ['Laba kotor per order', '<p>= harga rata-rata order × margin kotor.</p><p>Uang yang tersisa dari satu closing <b>sebelum</b> dipotong biaya iklan. Ini batas paling atas yang boleh dihabiskan untuk mendapatkan satu pembeli.</p>'],
  h_impas: ['CPA impas', '<p><b>CPA</b> = biaya iklan untuk mendapatkan 1 closing (spend ÷ purchase).</p><p>CPA impas = laba kotor per order. Kalau biaya per closing <b>lebih dari angka ini, setiap order justru rugi</b>.</p>'],
  h_target: ['CPA target', '<p>= laba kotor × porsi laba untuk iklan.</p><p>Inilah <b>batas aman</b> biaya per closing. Selama CPA aktual di bawah angka ini, iklan menghasilkan laba bersih sesuai keinginanmu.</p><p class="muted">Pakai angka ini sebagai acuan saat menilai iklan di Ads Manager.</p>'],
  h_perkiraan: ['CPA perkiraan', '<p>Biaya per closing yang <b>seharusnya</b> didapat kalau CPM dan semua rasio tahap sesuai isian kalkulator.</p><p>Rumus: CPM ÷ (1.000 × semua rasio dikalikan).</p><ul><li>Di bawah CPA target → rencana masuk akal.</li><li>Di atas CPA target → harga/margin terlalu tipis, atau patokan rasio terlalu rendah. Perbaiki penawaran dulu sebelum menambah budget.</li></ul>'],
  h_aktual: ['CPA aktual', '<p>Biaya per closing yang <b>benar-benar terjadi</b> di periode terpilih = spend dari Meta ÷ purchase tercatat.</p><ul><li><b>Hijau</b>: di bawah CPA target → aman, bisa di-scale 20–30% tiap 2–3 hari.</li><li><b>Kuning</b>: di antara target dan impas → masih untung tipis, perbaiki tahap yang merah di funnel.</li><li><b>Merah</b>: di atas impas → rugi, perbaiki dulu sebelum menambah budget.</li></ul>'],
  p_rumus: ['Rumus CPA', '<p>Biaya per closing ditentukan oleh harga tayang (CPM) dan persentase orang yang lolos di setiap tahap.</p><p>Artinya: menaikkan <b>satu</b> rasio saja (misal closing CS dari 15% ke 25%) langsung menurunkan biaya per closing dengan perbandingan yang sama.</p>'],
  p_batas: ['Batas biaya per tahap', '<p>Dihitung <b>mundur dari CPA target</b>. Ini angka maksimal yang boleh muncul di kolom Ads Manager supaya CPA akhir masih di bawah target (dengan asumsi rasio tahap lain sesuai patokan).</p><p>Pakai untuk menilai iklan lebih awal: kalau <b>CPC atau biaya per klik WA</b> sudah melewati batas, iklan itu hampir pasti tidak akan mencapai CPA target, walau belum ada purchase.</p>'],
  p_cpm: ['Maks CPM', '<p>CPM tertinggi yang masih aman. Kalau CPM di Ads Manager di atas angka ini, audiens terlalu mahal → perluas target atau ganti placement.</p>'],
  p_cpc: ['Maks CPC (link)', '<p>Biaya per klik link tertinggi yang masih aman. Lihat kolom <b>CPC (link)</b> di Ads Manager.</p>'],
  p_lpv: ['Maks biaya per LPV', '<p>Biaya per landing page view tertinggi yang masih aman. Lihat kolom <b>Cost per landing page view</b> di Ads Manager.</p>'],
  p_wa: ['Maks biaya per klik WA', '<p>Biaya per klik tombol WA (Contact) tertinggi yang masih aman. Lihat kolom <b>Cost per contact</b> di Ads Manager atau menu Klik Tombol WA.</p>'],
  p_chat: ['Maks biaya per chat', '<p>Biaya per chat masuk tertinggi yang masih aman. Untuk CTWA lihat kolom <b>Cost per messaging conversation started</b>.</p>'],
  p_cpa: ['CPA target', '<p>Batas biaya per closing (sama dengan kotak CPA target di atas).</p>'],
  p_naik: ['Rasio yang perlu dinaikkan', '<p>Kalau CPA perkiraan masih di atas target, ini nilai yang dibutuhkan untuk <b>satu</b> rasio saja (rasio lain tetap) supaya CPA tepat di target.</p><p>Pilih yang paling mudah dinaikkan. Biasanya paling cepat: <b>Purchase</b> (perbaiki CS) atau <b>Contact</b> (perbaiki landing page). Tulisan "tidak mungkin (&gt;100%)" artinya rasio itu saja tidak cukup.</p>'],
  p_hari: ['Perkiraan per hari', '<p>Dengan budget harian yang diisi dan CPA perkiraan, ini perkiraan jumlah closing, omzet, dan laba bersih setelah iklan per hari.</p><p class="muted">Hanya perkiraan dari patokan, bukan angka aktual.</p>'],
};
// v1.62.4: satu tanda per kelompok — beberapa kunci dipisah koma, pop-up menampilkan semuanya berurutan
const dot = (k, judul) => `<button type="button" class="info-dot" data-info="${[].concat(k).join(',')}"${judul ? ` data-judul="${esc(judul)}"` : ''} aria-label="Penjelasan ${esc(judul || INFO[[].concat(k)[0]]?.[0] || '')}"></button>`;
export function pasangInfo(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-info]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const ks = b.dataset.info.split(',').filter((k) => INFO[k]);
    if (!ks.length) return;
    if (ks.length === 1) { const [j, h] = INFO[ks[0]]; modal(j, `<div class="info-isi">${h}</div>`); return; }
    modal(b.dataset.judul || 'Penjelasan', `<div class="info-isi info-grup">${ks.map((k) => `<section><h4>${INFO[k][0]}</h4>${INFO[k][1]}</section>`).join('')}</div>`);
  });
}

export function hitung(T) {
  const st = STEPS[T.mode];
  const rates = st.map(([k]) => (Number(T[k]) || 0) / 100);
  const laba = T.harga * T.margin / 100;
  const cpaT = laba * T.porsi / 100;
  const perK = 1000 * rates.reduce((a, b) => a * b, 1); // closing per 1.000 tayangan
  const cpaEst = perK ? T.cpm / perK : Infinity;
  // batas biaya per tahap, dihitung mundur dari CPA target
  const max = []; let c = cpaT;
  for (let i = st.length - 1; i >= 0; i--) { c *= rates[i]; max.unshift(c); } // max[i] = biaya maks per "masuk tahap i"
  const need = rates.map((r) => (Number.isFinite(cpaEst) ? r * cpaEst / cpaT : Infinity)); // nilai yang dibutuhkan bila tahap lain tetap
  return { st, rates, laba, cpaT, perK, cpaEst, max, need, cpmMax: max[0] * 1000, closingHari: Number.isFinite(cpaEst) ? T.budget / cpaEst : 0 };
}

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const p1 = (v) => (Number.isFinite(v) ? (v * 100).toFixed(v < 0.1 ? 2 : 1).replace('.', ',') + '%' : '-');
const div = (a, b) => (b ? a / b : NaN);
const rpx = (v) => (Number.isFinite(v) ? rp(v) : '-');
const fmt = (v, u) => (u === 'Rp' ? (Number(v) ? Number(v).toLocaleString('id-ID') : '') : String(v).replace('.', ','));

let sel = { c: '', a: '', d: '' };
export const pilihanIklan = () => sel;

// Filter campaign / ad set / iklan (dipakai menu Funnel & Target dan Ringkasan; pilihan tersimpan bersama)
export function filterIklan(box, insAll, onChange) {
  if (!box) return;
  const camps = {}, sets = {}, adsMap = {};
  insAll.forEach((r) => {
    const cid = r.campaign_id || r.campaign_name || '-', aid = r.adset_id || r.adset_name || '-';
    camps[cid] = r.campaign_name || cid;
    sets[aid] = { name: r.adset_name || aid, c: cid };
    adsMap[r.ad_id] = { name: r.ad_name || r.ad_id, a: aid, c: cid };
  });
  const opt = (obj, cur, all, keep = () => true) => `<option value="">${all}</option>` +
    Object.entries(obj).filter(([k, v]) => keep(k, v)).sort((x, y) => String(x[1].name ?? x[1]).localeCompare(String(y[1].name ?? y[1])))
      .map(([k, v]) => `<option value="${esc(k)}" ${k === cur ? 'selected' : ''}>${esc(v.name ?? v)}</option>`).join('');
  // campaign CTWA: ada chat dimulai, tanpa landing page view
  const agg = {};
  insAll.forEach((r) => { const c = adsMap[r.ad_id].c; const a = (agg[c] ??= { ms: 0, lpv: 0 }); a.ms += r.msg_started || 0; a.lpv += r.lpv || 0; });
  Object.entries(agg).forEach(([c, a]) => { if (a.ms > 0 && a.lpv === 0) camps[c] = camps[c] + ' (CTWA)'; });
  const draw = () => {
    if (sel.c && !camps[sel.c]) sel = { c: '', a: '', d: '' };
    box.innerHTML = `
      <select data-f="c">${opt(camps, sel.c, 'Semua campaign')}</select>
      <select data-f="a">${opt(sets, sel.a, 'Semua ad set', (k, v) => !sel.c || v.c === sel.c)}</select>
      <select data-f="d">${opt(adsMap, sel.d, 'Semua iklan', (k, v) => (!sel.c || v.c === sel.c) && (!sel.a || v.a === sel.a))}</select>`;
  };
  box.onchange = (e) => {
    const s = e.target.closest('select'); if (!s) return;
    sel[s.dataset.f] = s.value;
    if (s.dataset.f === 'c') { sel.a = ''; sel.d = ''; }
    if (s.dataset.f === 'a') sel.d = '';
    draw(); onChange?.();
  };
  draw();
}

export async function render(el, ctx) {
  { const p = STEPS.web.find((x) => x[0] === 'purchase'); if (p && KATA.benchmark) p[3] = KATA.benchmark; }
  const { state } = ctx;
  const t = state.tenant;
  const old = t.target || {};
  const T = { ...DEF, ...old };
  // kompatibel dengan patokan v1.2
  if (old.lpv != null && old.oclp == null) T.oclp = old.lpv;
  if (old.wa != null && old.contact == null) T.contact = old.wa;
  if (old.closing != null && old.purchase == null) T.purchase = old.closing;
  const { from, to } = range(state.period);
  const { since: dFrom, until: dTo } = metaDates(state.period, t.ad_tz);
  const isAdmin = state.role !== 'cs';

  const [insAll, clicks, leads] = await Promise.all([
    api.insights(t.id, dFrom, dTo), api.clicks(t.id, from, to),
    api.leads(t.id, from, new Date(Date.parse(to) + 3 * 864e5).toISOString()),
  ]);
  const lastSync = t.last_sync_at || insAll.reduce((m, r) => (r.synced_at > m ? r.synced_at : m), '');
  const syncInfo = String(t.last_sync_info || '');

  el.innerHTML = `
  <div class="fz">
    <div class="fz-main">
      <div class="hasil" id="hasil"></div>
  <div class="card">
    <div class="card-head flat">
      <h3>Funnel aktual</h3>
      ${tzBeda(t.ad_tz) ? `<small class="muted">tanggal Meta ${dFrom === dTo ? dFrom : dFrom + ' s/d ' + dTo} (zona akun iklan ${esc(t.ad_tz)})</small>` : ''}
    </div>
    <div class="filters" id="filters"></div>
    ${insAll.length ? '' : `<div class="note warn" style="margin-bottom:12px"><div>Belum ada data Meta Ads untuk periode ini. Isi <b>Pengaturan → Meta Ads</b>, lalu tekan <b>Sinkron</b> di pojok kanan atas.</div></div>`}
    <div id="funnel"></div>
    <div id="diag"></div>
  </div>

  <div class="card flush">
    <div class="card-head"><h3>Per iklan vs patokan</h3></div>
    <table class="tbl"><thead><tr><th>Iklan</th><th class="r">Spend</th><th class="r">CTR</th><th class="r">OCLP</th><th class="r">Contact</th>
      <th class="r">Chat</th><th class="r">Purchase</th><th class="r">CPA</th><th class="r">ROAS</th><th>Status</th></tr></thead>
    <tbody id="perAd"></tbody><tfoot id="perAdTot"></tfoot></table>
  </div>    </div>
    <aside class="fz-side">
    <form class="card" id="calc">
      <div class="card-head flat"><h3>Kalkulator patokan<span id="dotBiz"></span></h3>
        <div class="seg" id="mode"><button type="button" data-m="web">Iklan ke website</button><button type="button" data-m="ctwa">Iklan CTWA</button></div></div>
      <div class="calc-grid" id="bizF"></div>
      <h4 class="sub">Rasio tiap tahap funnel<span id="dotStep"></span></h4>
      <div class="calc-grid" id="stepF"></div>
      ${isAdmin ? '<button class="btn primary" style="margin-top:12px">Simpan sebagai patokan</button>' : ''}
    </form>
      <div class="card" id="target"></div>
    </aside>
  </div>`;

  pasangInfo(el);
  // ---------------------------------------------------------- kalkulator
  const field = ([k, lbl, u, hint], v) => `<label><span>${lbl}</span><div class="unit"><input name="${k}" ${u === 'Rp' ? 'data-rp inputmode="numeric"' : 'inputmode="decimal"'} value="${fmt(v, u)}"><b>${u}</b></div><small class="hint">${hint}</small></label>`;
  const drawFields = () => {
    $('#bizF', el).innerHTML = BIZ.map((f) => field(f, T[f[0]])).join('');
    $('#dotBiz', el).innerHTML = dot(BIZ.map((f) => f[0]), 'Isian kalkulator');
    $('#dotStep', el).innerHTML = dot(STEPS[T.mode].map((f) => f[0]), 'Rasio tiap tahap funnel');
    $('#stepF', el).innerHTML = STEPS[T.mode].map(([k, lbl, rumus, hint]) => field([k, `${lbl} = ${rumus}`, '%', hint], T[k])).join('');
    el.querySelectorAll('#mode button').forEach((b) => b.classList.toggle('on', b.dataset.m === T.mode));
  };
  const read = () => {
    const f = $('#calc', el);
    [...BIZ, ...STEPS[T.mode]].forEach(([k, , u]) => {
      const raw = String(f[k]?.value ?? '');
      T[k] = u === 'Rp' ? Number(raw.replace(/\D/g, '')) || 0 : Number(raw.replace(/\./g, '').replace(',', '.')) || 0;
    });
  };

  const drawTarget = () => {
    const H = hitung(T);
    const st = H.st;
    const ok = H.cpaEst <= H.cpaT;
    const maxLbl = T.mode === 'web'
      ? ['Maks CPC (link)', 'Maks biaya per LPV', 'Maks biaya per klik WA', 'Maks biaya per chat', 'CPA target']
      : ['Maks CPC (link)', 'Maks biaya per chat', 'CPA target'];
    const maxKey = T.mode === 'web' ? ['p_cpc', 'p_lpv', 'p_wa', 'p_chat', 'p_cpa'] : ['p_cpc', 'p_chat', 'p_cpa'];
    $('#target', el).innerHTML = `
      <div class="card-head flat"><h3>Hasil & patokan Ads Manager${dot('p_rumus')}</h3></div>
      <div class="formula">CPA = CPM ÷ (1.000 × ${st.map(([, l]) => l).join(' × ')})<br>
        = ${rp(T.cpm)} ÷ (1.000 × ${H.rates.map((r) => p1(r)).join(' × ')}) = <b>${rpx(H.cpaEst)}</b></div>
      <h4 class="sub">Batas biaya per tahap (dari CPA target)${dot(['p_batas', 'p_cpm', ...maxKey], 'Batas biaya per tahap')}</h4>
      <table class="tbl compact"><tbody>
        <tr><td>Maks CPM</td><td class="r"><b>${rp(H.cpmMax)}</b></td></tr>
        ${[...H.max.slice(1), H.cpaT].map((v, i) => `<tr><td>${maxLbl[i]}</td><td class="r"><b>${rp(v)}</b></td></tr>`).join('')}
      </tbody></table>
      <h4 class="sub">${ok ? 'Sudah di bawah target. Batas aman tiap rasio:' : 'Supaya CPA = target, naikkan SALAH SATU rasio ini menjadi:'}${dot(['p_naik', 'p_hari'], 'Rasio & perkiraan per hari')}</h4>
      <table class="tbl compact"><tbody>${st.map(([k, l], i) => `<tr><td>${l}</td><td class="r">${p1(H.rates[i])} → <b class="${H.need[i] > 1 ? 'err-text' : ''}">${H.need[i] > 1 ? 'tidak mungkin (>100%)' : p1(H.need[i])}</b></td></tr>`).join('')}</tbody></table>
      <div class="note ${ok ? 'ok' : 'warn'}" style="margin-top:12px"><div>Budget <b>${rp(T.budget)}/hari</b> ≈ <b>${H.closingHari.toFixed(1).replace('.', ',')} closing/hari</b>,
        omzet ${rp(H.closingHari * T.harga)}, laba bersih setelah iklan ${rp(H.closingHari * (H.laba - (Number.isFinite(H.cpaEst) ? H.cpaEst : 0)))}.</div></div>`;
  };

  drawFields(); drawTarget();
  $('#calc', el).oninput = () => { read(); drawTarget(); drawActual(); };
  $('#mode', el).onclick = (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    read(); T.mode = b.dataset.m; drawFields(); drawTarget(); drawActual();
  };
  $('#calc', el).onsubmit = async (e) => {
    e.preventDefault(); read();
    try { await api.updateTenant(t.id, { target: { ...T } }); t.target = { ...T }; toast('Patokan tersimpan'); } catch (err) { toast(err.message, 'err'); }
  };

  // ---------------------------------------------------------- filter campaign / ad set / iklan
  filterIklan($('#filters', el), insAll, () => drawActual());

  // ---------------------------------------------------------- funnel aktual
  function drawActual() {
    const { H, filtered, ctwaCamp, insSel, insIds, adClicks, adLeads, A, isCtwa, P, steps, bad } = aktual(insAll, clicks, leads, T, sel);
    const top = Math.max(1, ...steps.map((s) => s.n));
    // ---- hasil (paling atas): patokan dari kalkulator + CPA aktual
    const cpaA = div(A.S, P), okEst = H.cpaEst <= H.cpaT;
    $('#hasil', el).innerHTML = `
      ${tile('Laba kotor per order', rp(H.laba), 'sebelum biaya iklan', '', 'store', false, ['h_laba', 'h_impas', 'h_target', 'h_perkiraan', 'h_aktual'])}
      ${tile('CPA impas', rp(H.laba), 'di atas ini rugi', 'bad', 'x', false, null)}
      ${tile('CPA target', rp(H.cpaT), `laba bersih ${rp(H.laba - H.cpaT)}/order`, 'ok', 'check', false, null)}
      ${tile('CPA perkiraan', rpx(H.cpaEst), `${H.perK.toFixed(2).replace('.', ',')} closing / 1.000 tayangan`, okEst ? 'ok' : 'bad', 'funnel', false, null)}
      ${tile('CPA aktual', rpx(cpaA), P ? `${num(P)} purchase · spend ${rp(A.S)}` : A.S ? `spend ${rp(A.S)}, belum purchase` : 'belum ada data', !Number.isFinite(cpaA) ? (A.S ? 'warn' : '') : cpaA <= H.cpaT ? 'ok' : cpaA <= H.laba ? 'warn' : 'bad', 'pulse', true, null)}`;
    $('#funnel', el).innerHTML = `
      <div class="fn-sum">
        ${sum('Jenis funnel', isCtwa ? 'CTWA' : 'Website')}${sum('Spend', A.S ? rp(A.S) : '-')}
        ${sum('Purchase', num(P))}${sum('CPA', rpx(div(A.S, P)))}${sum('ROAS', A.S && A.O ? (A.O / A.S).toFixed(2).replace('.', ',') + 'x' : '-')}
        ${sum('CPM', A.I ? rp(A.S / A.I * 1000) : '-')}${sum('Klik → purchase', p1(div(P, A.K)))}
      </div>
      <div class="fx" id="fx"></div>
      <div class="fn">${steps.map((s) => {
        const w = s.n ? Math.max(2, Math.sqrt(s.n / top) * 100) : 0;
        const rOk = Number.isFinite(s.r) && s.t != null ? s.r >= s.t : null;
        const cOk = Number.isFinite(s.cost) && s.max != null ? s.cost <= s.max : null;
        return `<div class="fn-row">
          <div class="fn-lbl"><b>${s.k}</b><small class="muted">${s.src}</small></div>
          <b class="fn-n">${num(s.n)}</b>
          <div class="fn-bar"><i style="width:${w}%"></i></div>
          <div class="fn-m">${s.l ? `<span class="badge ${rOk === null ? '' : rOk ? 'ok' : 'bad'}">${s.l} ${p1(s.r)}${s.t == null ? '' : ` <small>/ ${p1(s.t)}</small>`}</span>` : ''}${s.cl ? `<span class="badge ${cOk === null ? '' : cOk ? 'ok' : 'bad'}">${s.cl} ${rpx(s.cost)}${s.max == null ? '' : ` <small>/ ${rp(s.max)}</small>`}</span>` : ''}</div>
        </div>`;
      }).join('')}</div>
      ${!filtered && ctwaCamp.size ? `<div class="note warn" style="margin-bottom:8px"><div>${ctwaCamp.size} campaign CTWA tidak dimasukkan ke funnel website ini. Pilih campaign CTWA di filter untuk melihat funnelnya sendiri.</div></div>` : ''}
      <p class="muted small">${isCtwa ? `Funnel CTWA: chat dimulai dari Meta. Purchase = closing yang dicatat CS sebagai "Iklan CTWA" di Aventra (${num(A.CC)} chat tercatat), atau dari label WA Business bila angkanya lebih besar.` : 'Contact, chat & purchase dihitung dari klik iklan yang tercatat di Aventra.'} Angka setelah "/" = patokan.</p>`;

    const tips = {
      CTR: 'CTR rendah → kreatif/hook kurang menarik. Uji 2–3 kreatif baru dengan 3 detik pertama berbeda.',
      OCLP: 'OCLP rendah → halaman lambat di HP atau klik nyasar. Kompres gambar, cek placement Audience Network.',
      Contact: 'Contact rendah → isi halaman/penawaran kurang meyakinkan. Perjelas harga, testimoni, tombol WA di atas.',
      Chat: isCtwa ? 'Chat dimulai rendah → pesan sambutan/ice breaker kurang menarik.' : 'Chat rendah → pelanggan batal kirim di WA, atau CS belum mencatat semua chat di Aventra.',
      Purchase: 'Purchase rendah → CS: kecepatan balas, script, follow up, dan ketersediaan jadwal/stok.',
    };
    const fx = $('#fx', el);
    if (fx) {
      const box = fx.parentElement;
      let vert = null;
      const draw = () => {
        const w = box.clientWidth, v = w < 560, key = v + ':' + Math.round(w / 60);
        if (key === vert && fx.innerHTML) return;
        vert = key; fx.innerHTML = (A.I || A.W) ? flowSvg(steps, bad, v, w) : '';
      };
      draw();
      new ResizeObserver(draw).observe(box);
    }
    $('#diag', el).innerHTML = !A.I && !A.W ? '' : bad
      ? `<div class="note bad"><div><b>Titik bocor terbesar: ${esc(bad.l)} (${p1(bad.r)} dari patokan ${p1(bad.t)})</b><br>${tips[bad.l] || ''}</div></div>`
      : '<div class="note ok"><div><b>Semua tahap memenuhi patokan.</b> Kalau CPA juga di bawah target, siap di-scale 20–30% per 2–3 hari.</div></div>';

    // per iklan
    const g = {};
    const row = (id) => (g[id] ??= { name: '', S: 0, I: 0, K: 0, L: 0, MS: 0, MP: 0, W: 0, C: 0, P: 0, O: 0 });
    insSel.forEach((r) => { const x = row(r.ad_id); x.name = x.name || r.ad_name; x.S += Number(r.spend); x.I += r.impressions; x.K += r.link_clicks; x.L += r.lpv; x.MS += r.msg_started || 0; x.MP += r.purchase || 0; });
    const lb = Object.fromEntries(adLeads.map((l) => [l.click_id, l]));
    leads.filter((l) => l.sumber === 'ctwa' && l.ad_id && insIds.has(l.ad_id)).forEach((l) => {
      const x = row(l.ad_id); x.CC = (x.CC || 0) + 1; if (l.paid_at) { x.CP = (x.CP || 0) + 1; x.O += l.nilai || 0; }
    });
    adClicks.forEach((c) => {
      const x = row(c.ad_id || 'tanpa-id'); x.name = x.name || c.ad_name || c.utm_content || '(tanpa ID iklan)'; x.W++;
      const l = lb[c.id]; if (l) { x.C++; if (l.paid_at) { x.P++; x.O += l.nilai || 0; } }
    });
    $('#perAd', el).innerHTML = Object.values(g).sort((a, b) => b.S - a.S || b.W - a.W).map((x) => {
      const ctwa = x.MS > 0 && !x.L && !x.W;
      const pur = ctwa ? Math.max(x.CP || 0, x.MP) : x.P, cpa = div(x.S, pur);
      const st = !x.S ? '<span class="badge">tanpa data Meta</span>'
        : !pur ? (x.S > H.cpaT * 2 ? '<span class="badge bad">Matikan? 2× CPA tanpa purchase</span>' : '<span class="badge warn">Belum purchase</span>')
        : cpa <= H.cpaT ? '<span class="badge ok">Winning</span>' : cpa <= H.laba ? '<span class="badge warn">Di atas target</span>' : '<span class="badge bad">Rugi</span>';
      return `<tr><td data-l="Iklan" class="ad"><b>${esc(x.name)}</b>${ctwa ? ' <span class="tag">CTWA</span>' : ''}</td>
        <td class="r" data-l="Spend">${x.S ? rp(x.S) : '-'}</td><td class="r" data-l="CTR">${p1(div(x.K, x.I))}</td>
        <td class="r" data-l="OCLP">${ctwa ? '-' : p1(div(x.L, x.K))}</td><td class="r" data-l="Contact">${ctwa ? '-' : p1(div(x.W, x.L))}</td>
        <td class="r" data-l="Chat">${ctwa ? p1(div(x.MS, x.K)) : p1(div(x.C, x.W))}</td>
        <td class="r" data-l="Purchase">${num(pur)} <small class="muted">${ctwa ? p1(div(pur, x.MS)) : p1(div(x.P, x.C))}</small></td>
        <td class="r" data-l="CPA">${rpx(cpa)}</td><td class="r" data-l="ROAS">${x.S && x.O ? (x.O / x.S).toFixed(2).replace('.', ',') + 'x' : '-'}</td>
        <td data-l="Status">${st}</td></tr>`;
    }).join('') || '<tr><td colspan="10" class="empty">Belum ada data</td></tr>';

    // baris total (seperti "Results from N ads" di Ads Manager)
    const rows = Object.values(g);
    const T2 = rows.reduce((a, x) => {
      const ctwa = x.MS > 0 && !x.L && !x.W;
      a.S += x.S; a.I += x.I; a.K += x.K; a.O += x.O; a.n++;
      if (ctwa) { a.Kc += x.K; a.ch += x.MS; a.p += Math.max(x.CP || 0, x.MP); } else { a.Kw += x.K; a.L += x.L; a.W += x.W; a.ch += x.C; a.p += x.P; }
      return a;
    }, { S: 0, I: 0, K: 0, O: 0, n: 0, Kc: 0, Kw: 0, L: 0, W: 0, ch: 0, p: 0 });
    const cpaT = div(T2.S, T2.p);
    const stT = !T2.S ? '' : !T2.p ? '<span class="badge warn">Belum purchase</span>'
      : cpaT <= H.cpaT ? '<span class="badge ok">Di bawah target</span>' : cpaT <= H.laba ? '<span class="badge warn">Di atas target</span>' : '<span class="badge bad">Rugi</span>';
    $('#perAdTot', el).innerHTML = rows.length ? `<tr>
      <td data-l="Total"><b>Total ${num(T2.n)} iklan</b></td>
      <td class="r" data-l="Spend"><b>${rp(T2.S)}</b></td>
      <td class="r" data-l="CTR"><b>${p1(div(T2.K, T2.I))}</b></td>
      <td class="r" data-l="OCLP"><b>${p1(div(T2.L, T2.Kw))}</b></td>
      <td class="r" data-l="Contact"><b>${p1(div(T2.W, T2.L))}</b></td>
      <td class="r" data-l="Chat"><b>${num(T2.ch)}</b> <small class="muted">${p1(div(T2.ch, T2.W + T2.Kc))}</small></td>
      <td class="r" data-l="Purchase"><b>${num(T2.p)}</b> <small class="muted">${p1(div(T2.p, T2.ch))}</small></td>
      <td class="r" data-l="CPA"><b>${rpx(cpaT)}</b></td>
      <td class="r" data-l="ROAS"><b>${T2.S && T2.O ? (T2.O / T2.S).toFixed(2).replace('.', ',') + 'x' : '-'}</b></td>
      <td data-l="Status">${stT}</td></tr>` : '';
  }
  drawActual();

  const sb = $('#sync', el);
  if (sb) sb.onclick = async () => {
    sb.disabled = true; sb.lastChild.textContent = 'Menyinkron…';
    try {
      const r = await api.syncMeta(t.id, dFrom, dTo);
      if (r.tz) t.ad_tz = r.tz;
      toast(`Sinkron selesai: ${num(r.baris)} baris, spend ${rp(r.spend)}`);
      ctx.refresh();
    } catch (err) { toast(err.message, 'err'); sb.disabled = false; sb.lastChild.textContent = 'Sinkron data Meta'; }
  };
}

const tile = (l, v, s, c, ic, main, k) => `<div class="htile ${c} ${main ? 'main' : ''}"><span class="h-ic">${icon(ic)}</span><div><small>${l}${k ? dot(k, 'Arti kotak hasil') : ''}</small><b>${v}</b><span>${s}</span></div></div>`;
const tgt = (l, v, s, c = '') => `<div class="tg ${c}"><small>${l}</small><b>${v}</b><span>${s}</span></div>`;
const sum = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;

// ---------- hitung funnel aktual (dipakai juga di Ringkasan) ----------
export function aktual(insAll, clicks, leads, T, sel = { c: '', a: '', d: '' }) {
  const adsMap = {};
  insAll.forEach((r) => { adsMap[r.ad_id] = { a: r.adset_id || r.adset_name || '-', c: r.campaign_id || r.campaign_name || '-' }; });
  const agg = {};
  insAll.forEach((r) => { const c = adsMap[r.ad_id].c; const a = (agg[c] ??= { ms: 0, lpv: 0 }); a.ms += r.msg_started || 0; a.lpv += r.lpv || 0; });
  const ctwaCamp = new Set(Object.entries(agg).filter(([, a]) => a.ms > 0 && a.lpv === 0).map(([c]) => c));
  const H = hitung(T);
  const filtered = !!(sel.c || sel.a || sel.d);
  const insSel = insAll.filter((r) => {
    const m = adsMap[r.ad_id];
    return (!sel.c || m.c === sel.c) && (!sel.a || m.a === sel.a) && (!sel.d || r.ad_id === sel.d);
  });
  // Tanpa filter: funnel website saja (campaign CTWA punya alur berbeda, lihat dengan memilih campaign-nya)
  const ins = filtered ? insSel : insSel.filter((r) => !ctwaCamp.has(adsMap[r.ad_id].c));
  const adIds = new Set(ins.map((r) => r.ad_id));
  const adClicksAll = clicks.filter((c) => (filtered ? c.ad_id && adIds.has(c.ad_id) : c.ad_id || c.fbc));
  const adClicks = klikUnik(adClicksAll, new Set(leads.map((l) => l.click_id).filter(Boolean)));   // Contact unik per orang
  const ids = new Set(adClicks.map((c) => c.id));
  const adLeads = leads.filter((l) => ids.has(l.click_id));
  const paid = adLeads.filter((l) => l.paid_at);
  const metaLeads = adLeads.filter((l) => l.lead_sent_at); // event Lead yang sudah terkirim ke Meta
  // chat dari iklan CTWA yang dicatat CS di Aventra
  const insIds = new Set(insSel.map((r) => r.ad_id));
  const ctwaLeads = leads.filter((l) => l.sumber === 'ctwa' && l.ad_id && adIds.has(l.ad_id));
  const ctwaPaid = ctwaLeads.filter((l) => l.paid_at);
  const S = (k) => ins.reduce((s, r) => s + Number(r[k] || 0), 0);
  const A = { S: S('spend'), I: S('impressions'), K: S('link_clicks'), L: S('lpv'), V: S('view_content'), MC: S('contact'),
    MS: S('msg_started'), MP: S('purchase'), W: adClicks.length, WR: adClicksAll.length, C: adLeads.length, LM: metaLeads.length, P: paid.length, O: paid.reduce((s, l) => s + (l.nilai || 0), 0),
    CC: ctwaLeads.length, CP: ctwaPaid.length, CO: ctwaPaid.reduce((s, l) => s + (l.nilai || 0), 0) };
  const isCtwa = A.MS > 0 && A.L === 0 && A.W === 0;
  if (isCtwa) { A.O = A.CO; }
  const PC = Math.max(A.CP, A.MP); // purchase CTWA: dari Aventra, atau label WA bila lebih banyak
  const Tm = { ...T, mode: isCtwa ? 'ctwa' : 'web' };
  const Hm = hitung(Tm);
  const P = isCtwa ? PC : A.P;
  const steps = isCtwa ? [
    { k: 'Impresi', n: A.I, src: 'Meta' },
    { k: 'Klik link', n: A.K, src: 'Meta', l: 'CTR', r: div(A.K, A.I), t: Tm.wctr / 100, cost: div(A.S, A.K), max: Hm.max[1], cl: 'CPC' },
    { k: 'Chat dimulai', n: A.MS, src: 'Meta', l: 'Chat', r: div(A.MS, A.K), t: Tm.wchat / 100, cost: div(A.S, A.MS), max: Hm.max[2], cl: 'per chat' },
    { k: 'Purchase', n: PC, src: `Aventra ${num(A.CP)} · label WA ${num(A.MP)}`, l: 'Purchase', r: div(PC, A.MS), t: Tm.wpurchase / 100, cost: div(A.S, PC), max: Hm.cpaT, cl: 'CPA' },
  ] : [
    { k: 'Impresi', n: A.I, src: 'Meta' },
    { k: 'Klik link', n: A.K, src: 'Meta', l: 'CTR', r: div(A.K, A.I), t: Tm.ctr / 100, cost: div(A.S, A.K), max: Hm.max[1], cl: 'CPC' },
    { k: 'Landing page view', n: A.L, src: 'Meta', l: 'OCLP', r: div(A.L, A.K), t: Tm.oclp / 100, cost: div(A.S, A.L), max: Hm.max[2], cl: 'per LPV' },
    { k: 'Contact (klik WA)', n: A.W, src: `Aventra · ${A.WR > A.W ? `${num(A.WR)} klik, ${num(A.W)} orang` : 'orang unik'}${A.MC ? ` · Meta ${num(A.MC)}` : ''}`, l: 'Contact', r: div(A.W, A.L), t: Tm.contact / 100, cost: div(A.S, A.W), max: Hm.max[3], cl: 'per klik WA' },
    { k: 'Chat masuk', n: A.C, src: 'Aventra', l: 'Chat', r: div(A.C, A.W), t: Tm.chat / 100, cost: div(A.S, A.C), max: Hm.max[4], cl: 'per chat' },
    { k: 'Lead Meta', n: A.LM, src: 'terkirim ke Meta · sesuai batas tahap', l: 'Lead', r: div(A.LM, A.C), t: null, cost: div(A.S, A.LM), max: null, cl: 'per lead' },
    { k: 'Purchase', n: A.P, src: 'Aventra', l: 'Purchase', r: div(A.P, A.C), t: Tm.purchase / 100, cost: div(A.S, A.P), max: Hm.cpaT, cl: 'CPA' },
  ];
  // titik bocor = tahap dengan rasio paling jauh di bawah patokan
  const bad = steps.filter((s) => Number.isFinite(s.r) && s.t != null && s.r < s.t).sort((a, b) => a.r / a.t - b.r / b.t)[0];
  return { H, filtered, ctwaCamp, insSel, insIds, adClicks, adLeads, A, isCtwa, P, steps, bad, Hm, Tm };
}

// ---------- grafik alur funnel: garis berdenyut di titik bocor ----------
const SHORT = { 'Landing page view': 'Landing page', 'Contact (klik WA)': 'Klik WA', 'Chat dimulai': 'Chat dimulai' };
let fxSeq = 0;
// v1.60.4: animasi grafik funnel dijeda selama halaman di-scroll supaya gulir tetap mulus (tidak patah-patah)
let fxJedaT = 0;
document.addEventListener('scroll', () => {
  const svgs = document.querySelectorAll('.fx-svg');
  if (!svgs.length) return;
  const h = document.documentElement;
  if (!h.classList.contains('fx-jeda')) { h.classList.add('fx-jeda'); svgs.forEach((x) => x.pauseAnimations?.()); }
  clearTimeout(fxJedaT);
  fxJedaT = setTimeout(() => { h.classList.remove('fx-jeda'); document.querySelectorAll('.fx-svg').forEach((x) => x.unpauseAnimations?.()); }, 160);
}, { capture: true, passive: true });
// Grafik funnel: garis + titik pemberhentian, titik bergerak pelan, tahap terlemah (menurut patokan pengguna) berdenyut merah
export function flowSvg(steps, bad, vertical, boxW = 1000) {
  const id = 'fx' + (++fxSeq);
  const n = steps.length, top = Math.max(1, ...steps.map((s) => s.n || 0));
  const st = (s, i) => (!i ? 'na' : !Number.isFinite(s.r) ? 'na' : s.t == null || s.r >= s.t ? 'ok' : 'bad'); // tanpa patokan (Lead Meta) = netral hijau
  const short = (v) => (v >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' jt' : v >= 1e5 ? Math.round(v / 1e3) + ' rb' : num(v));
  const rnd = (a) => Math.round(a * 10) / 10;
  const defs = `<defs>
    <linearGradient id="${id}b" ${vertical ? 'x1="0" y1="0" x2="0" y2="1"' : 'x1="0" y1="0" x2="1" y2="0"'}>
      <stop offset="0" stop-color="#3BF08A"/><stop offset=".55" stop-color="#1FB57A"/><stop offset="1" stop-color="#0E8C7A"/></linearGradient>
    <linearGradient id="${id}h" ${vertical ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="0" y1="0" x2="0" y2="1"'}>
      <stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>
    <linearGradient id="${id}r" ${vertical ? 'x1="0" y1="0" x2="0" y2="1"' : 'x1="0" y1="0" x2="1" y2="0"'}>
      <stop offset="0" stop-color="#FF5A5A" stop-opacity=".15"/><stop offset=".5" stop-color="#FF3B3B" stop-opacity=".9"/><stop offset="1" stop-color="#FF5A5A" stop-opacity=".25"/></linearGradient>
    <filter id="${id}g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="${id}s" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
  </defs>`;
  const pill = (x, y, s, i, anchor = 'middle') => {
    if (!s.l) return '';
    const k = st(s, i), worst = s === bad;
    const t1 = `${s.l} ${p1(s.r)}`, t2 = s.t == null ? 'dari chat masuk' : `patokan ${p1(s.t)}`;
    const w = Math.max(t1.length * 7.4, t2.length * 5.6) + 22, x0 = anchor === 'middle' ? x - w / 2 : x;
    return `<g class="fxp ${k} ${worst ? 'worst' : ''}"><rect x="${rnd(x0)}" y="${y - 19}" width="${rnd(w)}" height="38" rx="11"/>
      <text x="${rnd(x0 + w / 2)}" y="${y - 2}" class="t1">${esc(t1)}</text><text x="${rnd(x0 + w / 2)}" y="${y + 12}" class="t2">${esc(t2)}</text></g>`;
  };
  // titik kecil yang bergerak pelan di sepanjang garis
  const particles = (path, k, dur) => (k === 'na' ? '' : [0, 1].map((j) =>
    `<circle r="2.6" class="fxdot ${k}"><animateMotion dur="${dur}s" begin="-${rnd(j * dur / 2)}s" repeatCount="indefinite" path="${path}"/></circle>`).join(''));
  const stop = (x, y, s, i) => {
    const worst = s === bad, k = i ? st(s, i) : (steps[1] ? 'ok' : 'na');
    return (worst ? `<circle class="fxring" cx="${x}" cy="${y}" r="11"/><circle class="fxring d2" cx="${x}" cy="${y}" r="11"/>` : '')
      + `<circle cx="${x}" cy="${y}" r="11" class="fxstop ${worst ? 'worst' : i ? k : 'start'}"/><circle cx="${x}" cy="${y}" r="4.5" class="fxcore ${worst ? 'worst' : ''}"/>`;
  };
  let out = '';

  if (!vertical) {
    const W = Math.round(Math.max(760, Math.min(1000, boxW * 1.15))), H = 220, cy = 112, x0 = 74, gap = (W - 2 * x0) / (n - 1);
    const X = (i) => rnd(x0 + i * gap);
    out += `<line class="fxbase" x1="${X(0)}" y1="${cy}" x2="${X(n - 1)}" y2="${cy}"/>`;
    steps.forEach((s, i) => {
      if (!i) return;
      const k = st(s, i), worst = s === bad;
      if (worst) out += `<line class="fxglow" x1="${X(i - 1) + 13}" y1="${cy}" x2="${X(i) - 13}" y2="${cy}"/>`;
      out += `<line class="fxseg ${k} ${worst ? 'worst' : ''}" x1="${X(i - 1) + 13}" y1="${cy}" x2="${X(i) - 13}" y2="${cy}"/>`;
      out += particles(`M${X(i - 1) + 13},${cy} L${X(i) - 13},${cy}`, k, worst ? 3 : 4.5);
      out += pill(rnd((X(i - 1) + X(i)) / 2), 172, s, i);
    });
    steps.forEach((s, i) => {
      const worst = s === bad, x = X(i);
      out += stop(x, cy, s, i);
      out += `<text class="fxname" x="${x}" y="30">${esc((gap < 150 ? SHORT[s.k] || s.k : s.k).toUpperCase())}</text>`;
      out += `<text class="fxval ${worst ? 'worst' : ''}" x="${x}" y="62">${short(s.n || 0)}</text>`;
      if (worst) out += `<text class="fxtag" x="${x}" y="${cy - 22}">PERBAIKI DI SINI</text>`;
    });
    return `<div class="fxwrap"><svg viewBox="0 0 ${W} ${H}" class="fx-svg" role="img" aria-label="Grafik funnel">${defs}${out}</svg>${legend(bad)}</div>`;
  }

  // HP: vertikal
  const W = 360, gapY = 100, y0 = 40, cx = 44, H = y0 * 2 + gapY * (n - 1);
  const Y = (i) => y0 + i * gapY;
  out += `<line class="fxbase" x1="${cx}" y1="${Y(0)}" x2="${cx}" y2="${Y(n - 1)}"/>`;
  steps.forEach((s, i) => {
    if (!i) return;
    const k = st(s, i), worst = s === bad;
    if (worst) out += `<line class="fxglow" x1="${cx}" y1="${Y(i - 1) + 13}" x2="${cx}" y2="${Y(i) - 13}"/>`;
    out += `<line class="fxseg ${k} ${worst ? 'worst' : ''}" x1="${cx}" y1="${Y(i - 1) + 13}" x2="${cx}" y2="${Y(i) - 13}"/>`;
    out += particles(`M${cx},${Y(i - 1) + 13} L${cx},${Y(i) - 13}`, k, worst ? 3 : 4.5);
    out += pill(96, rnd((Y(i - 1) + Y(i)) / 2), s, i, 'start');
  });
  steps.forEach((s, i) => {
    const worst = s === bad;
    out += stop(cx, Y(i), s, i);
    out += `<text class="fxname l" x="96" y="${Y(i) - 7}">${esc((SHORT[s.k] || s.k).toUpperCase())}${worst ? ' · PERBAIKI' : ''}</text>`;
    out += `<text class="fxval l ${worst ? 'worst' : ''}" x="96" y="${Y(i) + 15}">${short(s.n || 0)}</text>`;
  });
  return `<div class="fxwrap"><svg viewBox="0 0 ${W} ${H}" class="fx-svg v" role="img" aria-label="Grafik funnel">${defs}${out}</svg>${legend(bad)}</div>`;
}
const legend = (bad) => `<div class="fx-legend">
  <span><i class="ok"></i>sesuai patokan</span><span><i class="bad"></i>di bawah patokan</span><span><i class="na"></i>belum ada data</span>
  ${bad ? `<b class="fx-alert"><span class="dotlive"></span>Perbaiki dulu: ${esc(bad.l)} ${p1(bad.r)} (patokan ${p1(bad.t)})</b>` : '<b class="fx-good">Semua tahap aman</b>'}
</div>`;
