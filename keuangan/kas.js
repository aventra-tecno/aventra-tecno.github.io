/* =====================================================================
   AVENTRA KEUANGAN — Buku Kas, Kas Bank, Laporan
   Baris kas berasal dari tiga tempat:
     erp   : buku kas ERP Mahyra (tabel kas), dibaca lewat penghubung
     order : order Mesin Cuci & order manual yang sudah disetujui finance
     kas   : pengeluaran & kas yang dicatat di sini (tabel keu_kas)
   Pengeluaran Mahyra yang dicatat di sini ditulis ke ERP, bukan ke keu_kas.
   Dimuat sebelum app.js; memakai fungsi bantu dari app.js saat dipanggil.
   ===================================================================== */
'use strict';
const K = { siap: false, erp: null, sendiri: [], manual: [], galat: {}, rek: '', bisnis: '', jenis: '', no: 0 };
const L = { bulan: '', bisnis: '', cabang: '', bahan: new Map(), galat: '', no: 0 };
const REK_BAWAAN = [['BCA', 'BCA'], ['MANDIRI', 'Mandiri'], ['TUNAI', 'Tunai'], ['QRIS', 'QRIS']];
const SUMBER = { pesanan: 'Order', order: 'Order', pengeluaran: 'Pengeluaran', gaji: 'Gaji', manual: 'Manual', pindah: 'Pindah dana' };
const kunciRek = r => String(r.kode || r.nama || '').toUpperCase();
const daftarRek = () => K.erp ? K.erp.rekening.map(r => ({ ...r, kunci: kunciRek(r) }))
  : REK_BAWAAN.map(([kunci, nama]) => ({ kunci, nama, saldo_awal: 0, masuk: 0, keluar: 0 }));
const namaRek = k => (daftarRek().find(r => r.kunci === k) || { nama: k || '-' }).nama;
const galatErp = m => /Permintaan tidak dikenal/.test(m) ? 'SQL 5_MAHYRA_kas_laporan.sql belum dijalankan di Supabase Mahyra.' : /belum dipasang/.test(m) ? 'SQL 4_AGENDA_kas_laporan.sql belum dijalankan di Supabase Agenda.' : m;

async function muatKas() {
  const no = ++K.no, [dari, sampai] = rentang(), galat = {};
  SIBUK = true; tandaSegar();
  const coba = async (k, f) => { try { return await f(); } catch (e) { console.error(k, e); galat[k] = galatErp(e.message); return null; } };
  const [erp, sendiri, manual, mc] = await Promise.all([
    coba('Mahyra', () => rpc('keu_kas_mahyra', { p_dari: dari, p_sampai: sampai })),
    coba('Pengeluaran', () => rpc('keu_kas_daftar')),
    coba('Order manual', () => rpc('keu_manual_daftar', { p_dari: '2020-01-01', p_sampai: '2100-01-01' })),
    coba('Mesin Cuci', muatMc)]);
  if (no !== K.no) return;
  if (erp) K.erp = { ...erp, dari, sampai }; else if (K.erp && (K.erp.dari !== dari || K.erp.sampai !== sampai)) K.erp.kas = [];
  if (sendiri) K.sendiri = sendiri;
  if (manual) K.manual = manual.map(dariManual);
  if (mc) MC = mc;
  K.galat = galat; K.siap = true; K.waktu = Date.now(); SIBUK = false;
  if (HAL === 'kas' || HAL === 'bank') gambar(); else tandaSegar();
}

/* Baris kas di luar ERP, semua tanggal */
function kasLuar() {
  const a = [];
  for (const o of [...K.manual, ...(MC || [])]) if (o.st === 'disetujui') a.push({
    src: 'order', id: o.src + o.id, tanggal: o.tanggal, bisnis: o.bisnis, jenis: 'masuk', kategori: 'Penjualan', sumber: 'order',
    ket: o.nomor + ' · ' + o.nama, nominal: o.total, rek: o.metode === 'Tunai' ? 'TUNAI' : o.metode === 'QRIS' ? 'QRIS' : String(o.rekening || 'BCA').toUpperCase()
  });
  for (const k of K.sendiri) {
    const d = { src: 'kas', id: k.id, tanggal: k.tanggal, bisnis: k.bisnis_id, kategori: k.kategori, sumber: k.sumber, ket: k.keterangan, nominal: Number(k.nominal), bukti: k.ada_bukti, oleh: k.oleh, dibuat: k.dibuat };
    if (k.jenis === 'pindah') a.push({ ...d, jenis: 'keluar', rek: k.rekening, ket: d.ket || 'Ke ' + namaRek(k.tujuan) }, { ...d, jenis: 'masuk', rek: k.tujuan, ket: d.ket || 'Dari ' + namaRek(k.rekening) });
    else a.push({ ...d, jenis: k.jenis, rek: k.rekening });
  }
  return a;
}
function kasSemua() {
  const [dari, sampai] = rentang(), peta = new Map(daftarRek().map(r => [r.id, r.kunci]));
  const erp = ((K.erp && K.erp.kas) || []).map(k => ({
    src: 'erp', id: k.id, tanggal: k.tanggal, bisnis: 'mahyra', cabang: k.cabang, jenis: k.jenis, kategori: k.kategori || '-', sumber: k.sumber,
    ket: k.keterangan, nominal: Number(k.nominal), rek: peta.get(k.rekening_id) || '', dibuat: k.dibuat
  }));
  return [...erp, ...kasLuar().filter(k => k.tanggal >= dari && k.tanggal <= sampai)]
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || String(b.dibuat || '').localeCompare(String(a.dibuat || '')));
}
const jml = (a, j) => a.reduce((t, k) => t + (!j || k.jenis === j ? k.nominal : 0), 0);
const chipPer = () => `<div class="chip-b" role="group" aria-label="Periode">${PER.map(([k, l]) => `<button class="chip" data-per="${k}" aria-pressed="${S.per === k}">${k === 'pilih' && S.per === 'pilih' ? labelRentang() : l}</button>`).join('')}</div>`;
const labelRentang = () => { const [a, b] = rentang(); return a === b ? tgl(a) : tgl(a, { day: 'numeric', month: 'short' }) + ' – ' + tgl(b); };
const bisnisTampil = () => AKU.bisnis.filter(b => b.aktif || K.sendiri.some(k => k.bisnis_id === b.id));
const chipBisnis = (atribut, aktif) => `<div class="chip-b" role="group" aria-label="Bisnis"><button class="chip" data-${atribut}="" aria-pressed="${!aktif}">Semua bisnis</button>${bisnisTampil().map(b => `<button class="chip" data-${atribut}="${esc(b.id)}" aria-pressed="${aktif === b.id}"><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}</button>`).join('')}</div>`;
const petak = (l, v, k, h) => `<div class="petak"><span>${l}</span><b class="angka ${k || ''}">${v}</b>${h ? `<small>${h}</small>` : ''}</div>`;
const galatKas = () => Object.entries(K.galat).map(([k, v]) => `<div class="galat" role="alert">Data ${esc(k)} gagal dimuat, jadi angka di bawah belum lengkap. ${esc(v)}</div>`).join('');

function daftarKas(a) {
  if (!a.length) return kosong('Belum ada transaksi', 'Tidak ada kas yang cocok di periode ini.');
  let h = '', hari = '';
  for (const k of a.slice(0, 300)) {
    if (k.tanggal !== hari) { hari = k.tanggal; h += `<h3 class="hari">${tgl(hari, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>`; }
    h += `<div class="mutasi"><div><b>${esc(k.kategori)}</b>${k.ket ? `<p>${esc(k.ket)}</p>` : ''}
      <div class="t"><span class="tag"><i class="titik" style="background:${warna(k.bisnis)}"></i>${esc(bisnis(k.bisnis).nama)}${k.cabang ? ' ' + esc(k.cabang) : ''}</span><span class="tag">${esc(namaRek(k.rek))}</span><span class="tag">${SUMBER[k.sumber] || esc(k.sumber || '-')}</span>
      ${k.bukti ? `<button class="taut" data-nota="${esc(k.id)}">Lihat nota</button>` : ''}${k.src === 'kas' ? `<button class="taut m" data-hapuskas="${esc(k.id)}">Hapus</button>` : ''}</div></div>
      <strong class="angka ${k.jenis}">${k.jenis === 'masuk' ? '+' : '−'} ${rp(k.nominal)}</strong></div>`;
  }
  return h + (a.length > 300 ? `<p class="pudar" style="padding-top:12px">Menampilkan 300 dari ${a.length} transaksi. Persempit periodenya.</p>` : '');
}
const tombolCatat = '<div class="aksi-kas"><button class="tbl" data-catat="pengeluaran">Catat pengeluaran</button><button class="tbl garis" data-catat="manual">Catat kas lain</button></div>';

/* ---------- BUKU KAS ---------- */
function halKas() {
  if (!K.siap) return $('main').innerHTML = memuat;
  const semua = kasSemua(), a = semua.filter(k => !K.bisnis || k.bisnis === K.bisnis), t = a.filter(k => !K.jenis || k.jenis === K.jenis);
  const n = j => a.filter(k => k.jenis === j).length;
  $('main').innerHTML = galatKas() + `<div class="alat">${chipPer()}${chipBisnis('kasbisnis', K.bisnis)}</div>
    <div class="petak-g">${petak('Kas masuk', rp(jml(a, 'masuk')), 'masuk', n('masuk') + ' transaksi')}${petak('Kas keluar', rp(jml(a, 'keluar')), 'keluar', n('keluar') + ' transaksi')}${petak('Selisih', rp(jml(a, 'masuk') - jml(a, 'keluar')), '', labelRentang())}</div>
    ${K.bisnis ? '' : `<section class="kartu" style="margin-bottom:14px"><h2>Per bisnis</h2><div class="gulung"><table class="tabel angka"><thead><tr><th>Bisnis</th><th>Masuk</th><th>Keluar</th><th>Selisih</th></tr></thead><tbody>
      ${bisnisTampil().map(b => { const x = semua.filter(k => k.bisnis === b.id), m = jml(x, 'masuk'), l = jml(x, 'keluar'); return `<tr class="biasa"><td><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}</td><td>${koma(m)}</td><td>${koma(l)}</td><td>${koma(m - l)}</td></tr>`; }).join('')}
      <tr><td>Total</td><td>${koma(jml(semua, 'masuk'))}</td><td>${koma(jml(semua, 'keluar'))}</td><td>${koma(jml(semua, 'masuk') - jml(semua, 'keluar'))}</td></tr></tbody></table></div></section>`}
    <section class="kartu"><div class="judul-k"><h2>Buku kas</h2>${tombolCatat}</div>
      <div class="chip-b dalam" role="group" aria-label="Jenis">${[['', 'Semua'], ['masuk', 'Masuk'], ['keluar', 'Keluar']].map(([k, l]) => `<button class="chip" data-kasjenis="${k}" aria-pressed="${K.jenis === k}">${l}</button>`).join('')}</div>${daftarKas(t)}</section>`;
}

/* ---------- KAS BANK ---------- */
function saldoRek() {
  const luar = kasLuar(), dikenal = new Set(daftarRek().map(r => r.kunci));
  const isi = daftarRek().map(r => {
    const x = luar.filter(k => k.rek === r.kunci && (!r.tgl_saldo_awal || k.tanggal >= String(r.tgl_saldo_awal).slice(0, 10)));
    const erp = Number(r.masuk) - Number(r.keluar), masuk = Number(r.masuk) + jml(x, 'masuk'), keluar = Number(r.keluar) + jml(x, 'keluar');
    const per = new Map([['mahyra', erp]]); x.forEach(k => per.set(k.bisnis, (per.get(k.bisnis) || 0) + (k.jenis === 'masuk' ? 1 : -1) * k.nominal));
    return { ...r, masuk, keluar, saldo: Number(r.saldo_awal) + masuk - keluar, per };
  });
  const sisa = luar.filter(k => !dikenal.has(k.rek));
  if (sisa.length) isi.push({ kunci: '?', nama: 'Rekening lain', saldo_awal: 0, masuk: jml(sisa, 'masuk'), keluar: jml(sisa, 'keluar'), saldo: jml(sisa, 'masuk') - jml(sisa, 'keluar'), per: new Map() });
  return isi;
}
function halBank() {
  if (!K.siap) return $('main').innerHTML = memuat;
  const s = saldoRek(), dikenal = new Set(daftarRek().map(r => r.kunci));
  const a = kasSemua().filter(k => (!K.rek || (K.rek === '?' ? !dikenal.has(k.rek) : k.rek === K.rek)) && (!K.bisnis || k.bisnis === K.bisnis));
  $('main').innerHTML = galatKas() + `<section class="hero" style="margin-top:0"><div>Total saldo semua rekening</div><div class="besar angka">${rp(s.reduce((t, r) => t + r.saldo, 0))}</div>
      <div class="trio empat angka">${s.map(r => `<div><span>${esc(r.nama)}</span><b>${rp(r.saldo)}</b></div>`).join('')}</div></section>
    <div class="bisnis-g">${s.map(r => `<button class="kartu rek" data-rek="${esc(r.kunci)}" aria-pressed="${K.rek === r.kunci}"><span class="nama">${esc(r.nama)}</span><span class="pudar">${esc([r.nomor, r.atas_nama].filter(Boolean).join(' · ') || 'Tanpa nomor rekening')}</span>
      <span class="nilai angka">${rp(r.saldo)}</span>
      <span class="rinci"><span>Saldo awal${r.tgl_saldo_awal ? ' per ' + tgl(String(r.tgl_saldo_awal).slice(0, 10)) : ''}</span><b class="angka">${rp(r.saldo_awal)}</b></span>
      ${[...r.per].filter(([, v]) => v).map(([b, v]) => `<span class="rinci"><span>${esc(bisnis(b).nama)}</span><b class="angka">${v > 0 ? '+' : ''}${rp(v)}</b></span>`).join('')}</button>`).join('')}</div>
    <section class="kartu"><div class="judul-k"><h2>Mutasi ${K.rek ? esc(K.rek === '?' ? 'rekening lain' : namaRek(K.rek)) : 'semua rekening'}</h2>${tombolCatat}</div>
      <div class="alat dalam">${chipPer()}${chipBisnis('kasbisnis', K.bisnis)}</div>
      <div class="petak-g rata">${petak('Masuk', rp(jml(a, 'masuk')), 'masuk')}${petak('Keluar', rp(jml(a, 'keluar')), 'keluar')}${petak('Selisih', rp(jml(a, 'masuk') - jml(a, 'keluar')))}</div>${daftarKas(a)}</section>`;
}

/* ---------- catat pengeluaran / kas ---------- */
function formKas(sumber) {
  const f = { sumber, jenis: sumber === 'pengeluaran' ? 'keluar' : 'masuk', bisnis_id: K.bisnis || '', tanggal: hariIni(), nominal: 0, rekening: 'BCA', tujuan: 'TUNAI', bukti: '' };
  const kat = (K.erp && K.erp.kategori) || [], kat0 = ['Sewa Tempat', 'Listrik & Air', 'Gaji & Tunjangan', 'Marketing & Promosi', 'Perlengkapan & Aset', 'Lain-lain'];
  const opsiRek = p => daftarRek().map(r => `<option value="${esc(r.kunci)}" ${r.kunci === p ? 'selected' : ''}>${esc(r.nama)}${r.nomor ? ' · ' + esc(r.nomor) : ''}</option>`).join('');
  const keluar = sumber === 'pengeluaran';
  const l = lembar(l => l.innerHTML = `<header><div><h2>${keluar ? 'Catat pengeluaran' : 'Catat kas lain'}</h2>${keluar ? '' : '<p class="pudar">Modal, setoran, penarikan, atau pindah dana. Untuk biaya usaha pakai Catat pengeluaran.</p>'}</div><button class="tutup" data-tutup aria-label="Tutup">${ik('x', 20)}</button></header>
    <form class="gulir" id="fKas" novalidate><div class="isian" style="margin-bottom:0"><span>${keluar ? 'Pengeluaran dari bisnis' : 'Untuk bisnis'}</span></div>
      <div class="pilih-b" role="group" aria-label="Bisnis">${AKU.bisnis.filter(b => b.aktif).map(b => `<button type="button" data-fb="${esc(b.id)}" aria-pressed="${f.bisnis_id === b.id}"><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}</button>`).join('')}</div>
      <label class="isian" id="bCabang"><span>Cabang Mahyra</span><select name="cabang_id"><option value="">Pilih cabang</option>${((K.erp && K.erp.cabang) || []).map(c => `<option value="${esc(c.id)}">${esc(c.nama)}</option>`).join('')}</select></label>
      ${keluar ? '' : `<label class="isian"><span>Jenis</span><select name="jenis"><option value="masuk">Kas masuk</option><option value="keluar">Kas keluar</option><option value="pindah">Pindah dana antar rekening</option></select></label>`}
      <label class="isian" id="bKat"><span>Kategori</span><select name="kategori">${keluar ? (kat.length ? kat.map(k => `<option value="${esc(k.id)}">${esc(k.nama)}</option>`) : kat0.map(k => `<option>${k}</option>`)).join('')
        : ['Modal awal', 'Setoran ke bank', 'Tarik tunai dari bank', 'Penarikan pemilik', 'Pemasukan lain', 'Koreksi saldo'].map(k => `<option>${k}</option>`).join('')}</select></label>
      <div class="dua"><label class="isian"><span>Nominal (Rp)</span><input name="nominal" class="angka" inputmode="numeric" autocomplete="off"></label><label class="isian"><span>Tanggal</span><input name="tanggal" type="date" value="${f.tanggal}"></label></div>
      <label class="isian"><span id="lRek">${keluar ? 'Dibayar dari' : 'Rekening'}</span><select name="rekening">${opsiRek('BCA')}</select></label>
      <label class="isian" id="bTuj" hidden><span>Pindah ke</span><select name="tujuan">${opsiRek('TUNAI')}</select></label>
      <label class="isian"><span>${keluar ? 'Keperluan' : 'Keterangan'}</span><textarea name="keterangan"></textarea></label>
      <div id="bNota"><div class="isian" style="margin-bottom:0"><span>Foto nota (boleh kosong)</span></div><label class="unggah"><input type="file" accept="image/*" name="berkas"><span id="pratinjau">Pilih foto nota</span></label></div></form>
    <div class="kaki"><button class="tbl lebih" form="fKas" id="simpanKas">Simpan</button></div>`);
  const F = $('#fKas', l), atur = () => {
    const m = f.bisnis_id === 'mahyra'; $('#bCabang').hidden = !m; $('#bNota').hidden = m || !keluar;
    const p = F.jenis && F.jenis.value === 'pindah'; $('#bTuj').hidden = !p; $('#bKat').hidden = p; $('#lRek').textContent = p ? 'Pindah dari' : keluar ? 'Dibayar dari' : 'Rekening';
  };
  atur();
  F.onclick = e => { const b = e.target.closest('[data-fb]'); if (!b) return; f.bisnis_id = b.dataset.fb; F.querySelectorAll('[data-fb]').forEach(x => x.setAttribute('aria-pressed', x === b)); atur(); };
  F.oninput = e => { if (e.target.name === 'nominal') { const n = angka(e.target.value); e.target.value = n ? n.toLocaleString('id-ID') : ''; } };
  F.onchange = async e => {
    if (e.target.name === 'jenis') atur();
    if (e.target.name === 'berkas' && e.target.files[0]) try { f.bukti = await kecilkan(e.target.files[0]); const i = new Image(); i.src = f.bukti; i.alt = 'Nota, ketuk untuk mengganti'; $('#pratinjau').replaceChildren(i); } catch (_) { pesan('File itu bukan gambar yang bisa dibaca', 1); }
  };
  F.onsubmit = async e => {
    e.preventDefault(); const kurang = (t, x) => { pesan(t, 1); if (x) F[x].focus(); }, mah = f.bisnis_id === 'mahyra';
    if (!f.bisnis_id) return kurang('Pilih bisnisnya dulu');
    if (mah && !K.erp) return kurang('Data Mahyra belum terhubung, jadi belum bisa dicatat ke ERP');
    if (mah && !F.cabang_id.value) return kurang('Pilih cabang Mahyra', 'cabang_id');
    if (!angka(F.nominal.value)) return kurang('Isi nominalnya', 'nominal');
    if (!F.tanggal.value) return kurang('Isi tanggalnya', 'tanggal');
    if (keluar && !F.keterangan.value.trim()) return kurang('Isi keperluannya', 'keterangan');
    const jenis = keluar ? 'keluar' : F.jenis.value, idRek = k => (daftarRek().find(r => r.kunci === k) || {}).id;
    if (jenis === 'pindah' && F.rekening.value === F.tujuan.value) return kurang('Rekening asal dan tujuan tidak boleh sama', 'tujuan');
    const d = { bisnis_id: f.bisnis_id, tanggal: F.tanggal.value, jenis, sumber: keluar ? 'pengeluaran' : jenis === 'pindah' ? 'pindah' : 'manual', nominal: angka(F.nominal.value),
      kategori: F.kategori.selectedOptions[0].textContent, rekening: F.rekening.value, tujuan: jenis === 'pindah' ? F.tujuan.value : '', keterangan: F.keterangan.value.trim() };
    if (mah) Object.assign(d, { cabang_id: F.cabang_id.value, rekening_id: idRek(d.rekening), tujuan_id: idRek(d.tujuan) || '', kategori_id: keluar ? F.kategori.value : '' });
    else if (keluar && f.bukti) d.bukti = f.bukti;
    const b = $('#simpanKas'); b.disabled = true; b.textContent = 'Menyimpan…';
    try { await rpc('keu_kas_simpan', { d }); L.bahan.clear(); tutup(); pesan(mah ? 'Tercatat di ERP Mahyra' : 'Tersimpan di buku kas'); muatKas(); }
    catch (x) { b.disabled = false; b.textContent = 'Simpan'; pesan(galatErp(x.message), 1); }
  };
}
function kecilkan(file) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(file), i = new Image();
    i.onload = () => { const k = Math.min(1, 1400 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .72)); };
    i.onerror = () => { URL.revokeObjectURL(u); no(); }; i.src = u;
  });
}
async function hapusKas(id) {
  const k = K.sendiri.find(x => x.id === id); if (!k) return;
  if (!await tanya({ judul: 'Hapus catatan ini?', teks: `${k.kategori} ${rp(k.nominal)}, ${tgl(k.tanggal)}. Saldo dan laporan ikut berubah.`, tombol: 'Hapus', merah: 1 })) return;
  try { await rpc('keu_kas_hapus', { p_id: id }); pesan('Catatan dihapus'); muatKas(); } catch (e) { pesan(e.message, 1); }
}

/* ---------- LAPORAN ----------
   Laba Mahyra dihitung dengan fungsi milik ERP sendiri, diambil dari
   /mahyra/office.html saat dibuka. Jadi hasilnya selalu sama dengan menu
   Laporan di Portal Office, termasuk bila rumus gajinya diubah di sana. */
const FUNGSI_ERP = ['sum', 'get', 'nm', 'ZONA', '_fmtTgl', 'today', 'tglLokal', 'periode', 'rp', 'antara', 'TABEL_BERSAMA', 'lingkupSaya', 'dalamLingkup', 'MODEL_AWAL', 'cabangBiaya', 'modelAktif', 'muatModel',
  'REKENING_BAWAAN', 'daftarRekening', 'rekeningKode', 'rekeningOrder', 'liburKaryawan', 'skemaBerlaku', 'skemaKaryawan', 'hariEfektif', 'jatahKerja', 'periodeItem', 'rincianGaji', 'bonusOmzet', 'hitungCS', 'hitungRealisasi'];
let MESIN = null;
function rakitMesin(html) {
  const b = html.split('\n'), kode = [];
  for (const n of FUNGSI_ERP) {
    const i = b.findIndex(x => new RegExp(`^(?:function ${n}\\(|const ${n}=)`).test(x));
    if (i < 0) throw new Error('Rumus ' + n + ' tidak ditemukan di ERP');
    let t = '', ok = false;
    for (let j = i; j < Math.min(b.length, i + 220) && !ok; j++) { t += b[j] + '\n'; try { new Function(t); ok = true; } catch (_) {} }
    if (!ok) throw new Error('Rumus ' + n + ' di ERP tidak terbaca');
    kode.push(t);
  }
  return new Function('DB', 'ME', `let MODELS={}, CAB_BIAYA=null;\n${kode.join('')}\nmuatModel();
    return (cab, per) => { CAB_BIAYA = cab; return { R: hitungRealisasi(cab, per, modelAktif()), rekeningOrder, daftarRekening }; };`);
}
async function mesinErp() {
  if (!MESIN) { const r = await fetch('../mahyra/office.html', { cache: 'no-cache' }); if (!r.ok) throw new Error('Rumus laporan ERP tidak bisa dibuka'); MESIN = rakitMesin(await r.text()); }
  return MESIN;
}
async function muatLaporan(paksa) {
  const no = ++L.no, bulan = L.bulan || (L.bulan = hariIni().slice(0, 7)); SIBUK = true; tandaSegar(); L.galat = {};
  if (paksa) L.bahan.clear();
  const coba = async (k, f) => { try { return await f(); } catch (e) { console.error(k, e); if (no === L.no) L.galat[k] = galatErp(e.message); return null; } };
  const [mesin, data, kas, man, mc] = await Promise.all([coba('Mahyra', mesinErp), L.bahan.get(bulan) || coba('Mahyra', () => rpc('keu_laporan_mahyra', { p_bulan: bulan })),
    coba('Pengeluaran', () => rpc('keu_kas_daftar')), coba('Order manual', () => rpc('keu_manual_daftar', { p_dari: bulan + '-01', p_sampai: akhirBulan(bulan) })), coba('Mesin Cuci', muatMc)]);
  if (no !== L.no) return;
  if (data) L.bahan.set(bulan, data); if (kas) K.sendiri = kas; if (mc) MC = mc;
  L.erp = mesin && data ? { hitung: mesin(data, { role: 'owner' }), DB: data } : null;
  L.order = [...(man || []).map(dariManual), ...(MC || [])].filter(o => o.tanggal.startsWith(bulan)); L.siap = bulan; SIBUK = false;
  if (HAL === 'laporan') gambar(); else tandaSegar();
}
const persen = (a, b) => b ? koma(Math.round(a / b * 1000) / 10) + '%' : '—';
const kelompok = (a, f, v) => { const m = new Map(); a.forEach(x => { const k = f(x) || '-', y = m.get(k) || { nama: k, n: 0, total: 0 }; y.n++; y.total += v(x); m.set(k, y); }); return [...m.values()].sort((x, y) => y.total - x.total); };

/* Hasil laporan satu bisnis: { pendapatan, order, biaya, laba, pos[], tabel[] } atau null bila ERP tidak terbaca */
function hitungLaporan(id, cabang) {
  const order = L.order.filter(o => o.bisnis === id && o.st === 'disetujui' && !cabang), masukO = jumlah(order);
  const keluar = K.sendiri.filter(k => k.bisnis_id === id && k.sumber === 'pengeluaran' && k.tanggal.startsWith(L.bulan));
  if (id !== 'mahyra') {
    const biaya = kelompok(keluar, k => k.kategori, k => Number(k.nominal)), tot = biaya.reduce((t, b) => t + b.total, 0);
    return {
      pendapatan: masukO, order: order.length, biaya: tot, laba: masukO - tot, tunggu: L.order.filter(o => o.bisnis === id && (o.st === 'menunggu' || o.st === 'belum')),
      pos: [['Pendapatan', masukO, order.length + ' order disetujui finance'], ...biaya.map(b => [b.nama, -b.total, b.n + ' pengeluaran'])],
      tabel: [['Layanan terlaris', kelompok(order, o => o.layanan, o => o.total)], ['Pembayaran per rekening', kelompok(order, o => o.metode === 'Transfer' ? namaRek(String(o.rekening || 'BCA').toUpperCase()) : o.metode, o => o.total)]]
    };
  }
  if (!L.erp) return null;
  const { R, rekeningOrder } = L.erp.hitung(cabang || 'semua', L.bulan), DB = L.erp.DB, nama = (t, x) => (DB[t].find(y => y.id === x) || { nama: '-' }).nama;
  const ps = DB.pesanan.filter(p => ['selesai', 'complete'].includes(p.status) && String(p.tgl_kerja || p.tanggal).startsWith(L.bulan) && (!cabang || p.cabang_id === cabang)), idp = new Set(ps.map(p => p.id));
  const it = DB.item.filter(i => idp.has(i.pesanan_id) && i.status === 'selesai'), nilai = i => Number(i.subtotal ?? i.harga ?? 0), tot = p => Number(p.total);
  const sdm = R.komisi + R.bonus + R.upah + R.gajiStaf, biaya = R.total;
  const terapis = kelompok(it.filter(i => i.terapis_id), i => nama('karyawan', i.terapis_id), nilai).map(x => ({ ...x, komisi: it.filter(i => i.terapis_id && nama('karyawan', i.terapis_id) === x.nama).reduce((t, i) => t + Number(i.komisi || 0), 0) })).sort((a, b) => b.n - a.n);
  return {
    pendapatan: R.omzet + masukO, order: R.jmlOrder + order.length, biaya, sdm, laba: R.laba + masukO, erp: true, tunggu: [],
    pos: [['Pendapatan layanan', R.omzet, R.jmlOrder + ' order selesai, sudah dikurangi diskon'], ['Order manual', masukO, order.length + ' order dari menu Buat Order di Agenda'],
      ['Komisi terapis', -R.komisi, 'sesuai skema gaji'], ['Upah, gaji pokok & jaminan minimal terapis', -R.upah], ['Bonus terapis', -R.bonus, 'order, target, service motor, BPJS'],
      ['Gaji Customer Service & staf kantor', -R.gajiStaf, R.gajiCS ? 'termasuk CS ' + rp(R.gajiCS) : ''], ['Biaya operasional', -R.pengeluaran, 'pengeluaran disetujui'], ['Penyusutan & perkiraan biaya lain', -R.manual, 'diisi di Struktur Biaya ERP']].filter(p => p[1]),
    tabel: [['Layanan terlaris', kelompok(it, i => nama('layanan', i.layanan_id), nilai)], ['Pembayaran per rekening', kelompok(ps, p => (rekeningOrder(p) || {}).nama, tot)], ['Per cabang', kelompok(ps, p => nama('cabang', p.cabang_id), tot)], ['Kinerja terapis', terapis, 1]]
  };
}
function halLaporan() {
  if (L.siap !== L.bulan || !L.order) return $('main').innerHTML = memuat;
  const h = hariIni().slice(0, 7), bulan = [...Array(12)].map((_, i) => { const [y, m] = h.split('-').map(Number); return new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7); });
  const cabang = L.bisnis === 'mahyra' && L.erp ? L.erp.DB.cabang : [];
  const atas = Object.entries(L.galat).map(([k, v]) => `<div class="galat" role="alert">Data ${esc(k)} gagal dimuat, jadi laporan belum lengkap. ${esc(v)}</div>`).join('') + `<div class="alat"><div class="pilihan"><select id="lBulan" aria-label="Bulan">${bulan.map(b => `<option value="${b}" ${b === L.bulan ? 'selected' : ''}>${tgl(b + '-01', { month: 'long', year: 'numeric' })}</option>`).join('')}</select>
      ${cabang.length ? `<select id="lCabang" aria-label="Cabang"><option value="">Semua cabang</option>${cabang.map(c => `<option value="${esc(c.id)}" ${c.id === L.cabang ? 'selected' : ''}>${esc(c.nama)}</option>`).join('')}</select>` : ''}</div>${chipBisnis('lapbisnis', L.bisnis)}</div>`;
  $('main').innerHTML = atas + (L.bisnis ? satuLaporan() : semuaLaporan());
}
const warnaLaba = n => n < 0 ? 'keluar' : 'masuk';
function semuaLaporan() {
  const r = bisnisTampil().map(b => ({ b, h: hitungLaporan(b.id) })), ada = r.filter(x => x.h), t = k => ada.reduce((s, x) => s + x.h[k], 0);
  return `<div class="petak-g">${petak('Pendapatan', rp(t('pendapatan')), '', t('order') + ' order')}${petak('Biaya', rp(t('biaya')), '', persen(t('biaya'), t('pendapatan')) + ' dari pendapatan')}${petak('Laba bersih', rp(t('laba')), warnaLaba(t('laba')), persen(t('laba'), t('pendapatan')) + ' dari pendapatan')}</div>
    <div class="bisnis-g">${r.map(({ b, h }) => `<button class="kartu rek" data-lapbisnis="${esc(b.id)}"><span class="nama"><i class="titik" style="background:${warna(b.id)}"></i>${esc(b.nama)}</span>${h ? `<span class="nilai angka ${warnaLaba(h.laba)}">${rp(h.laba)}</span><span class="rinci"><span>Laba bersih</span><b class="angka">${persen(h.laba, h.pendapatan)}</b></span>
      <span class="rinci"><span>Pendapatan</span><b class="angka">${rp(h.pendapatan)}</b></span><span class="rinci"><span>Biaya</span><b class="angka">${rp(h.biaya)}</b></span><span class="rinci"><span>Order</span><b class="angka">${h.order}</b></span>` : '<span class="pudar" style="margin-top:8px">Data ERP belum terbaca</span>'}</button>`).join('')}</div>`;
}
function satuLaporan() {
  const h = hitungLaporan(L.bisnis, L.bisnis === 'mahyra' ? L.cabang : ''); if (!h) return kosong('Laporan belum bisa ditampilkan', 'Data ERP Mahyra belum terbaca.');
  return `<div class="petak-g empat">${petak('Pendapatan', rp(h.pendapatan), '', h.order + ' order')}${petak('Rata-rata per order', rp(h.order ? h.pendapatan / h.order : 0))}${h.erp ? petak('Biaya karyawan', rp(h.sdm), '', persen(h.sdm, h.pendapatan) + ' dari pendapatan') : petak('Pengeluaran', rp(h.biaya), '', persen(h.biaya, h.pendapatan) + ' dari pendapatan')}${petak('Laba bersih', rp(h.laba), warnaLaba(h.laba), persen(h.laba, h.pendapatan) + ' dari pendapatan')}</div>
    ${h.tunggu.length ? `<div class="galat awas">${h.tunggu.length} order senilai ${rp(jumlah(h.tunggu))} belum disetujui, jadi belum dihitung.</div>` : ''}
    <section class="kartu" style="margin-bottom:14px"><h2>Laba rugi</h2>${h.erp ? '<p class="pudar">Dihitung dengan rumus Laporan di ERP Mahyra: order yang selesai dikerjakan.</p>' : ''}<table class="tabel angka lr"><tbody>
      ${h.pos.map(([n, v, k]) => `<tr class="biasa"><td>${esc(n)}${k ? `<small>${esc(k)}</small>` : ''}</td><td class="${v < 0 ? 'keluar' : ''}">${rp(v)}</td></tr>`).join('')}<tr><td>Laba bersih</td><td class="${warnaLaba(h.laba)}">${rp(h.laba)}</td></tr></tbody></table></section>
    <div class="dua-k">${h.tabel.map(([j, a, k]) => `<section class="kartu"><h2>${j}</h2>${a.length ? `<div class="gulung"><table class="tabel angka"><thead><tr><th>Nama</th><th>Order</th><th>Omzet</th>${k ? '<th>Komisi</th>' : ''}</tr></thead><tbody>${a.map(x => `<tr class="biasa"><td>${esc(x.nama)}</td><td>${x.n}</td><td>${koma(x.total)}</td>${k ? `<td>${koma(x.komisi)}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<p class="pudar" style="padding-top:8px">Belum ada data.</p>'}</section>`).join('')}</div>`;
}

/* ---------- kejadian ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-catat],[data-kasbisnis],[data-kasjenis],[data-rek],[data-nota],[data-hapuskas],[data-lapbisnis]'); if (!b) return; const d = b.dataset;
  if (d.catat) return formKas(d.catat);
  if ('kasbisnis' in d) { K.bisnis = d.kasbisnis; return gambar(); }
  if ('kasjenis' in d) { K.jenis = d.kasjenis; return gambar(); }
  if ('rek' in d) { K.rek = K.rek === d.rek ? '' : d.rek; return gambar(); }
  if ('lapbisnis' in d) { L.bisnis = d.lapbisnis; L.cabang = ''; gambar(); return scrollTo(0, 0); }
  if (d.nota) return rpc('keu_bukti_kas', { p_id: d.nota }).then(s => /^data:image\//.test(s || '') && zoom(s), x => pesan(x.message, 1));
  if (d.hapuskas) return hapusKas(d.hapuskas);
});
document.addEventListener('change', e => {
  if (e.target.id === 'lBulan') { L.bulan = e.target.value; gambar(); muatLaporan(); }
  if (e.target.id === 'lCabang') { L.cabang = e.target.value; gambar(); }
});
