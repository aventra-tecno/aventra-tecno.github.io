/* Aventra Agenda · Buat Order & Order Manual (admin Agenda)
   Order dicatat ke tabel keu_manual, lalu dicek finance di /keuangan/. */
var KEUP = null;                 // akses akun ini dari keu_profil: finance, admin, bisnis
var ORD = null, ORDERS = null, ORD_F = { st: '', q: '' };
var ORD_ST = { menunggu: ['Menunggu finance', 's-run'], belum: ['Belum ada bukti', 's-wait'], ditolak: ['Ditolak', 's-bad'], disetujui: ['Disetujui', 's-ok'], batal: ['Batal', 's-wait'] };
var ORD_INFO = {
  mahyra: 'Hanya untuk order yang tidak dicatat di ERP Mahyra. Order di ERP sudah masuk finance otomatis.',
  mc: 'Hanya untuk order yang tidak dicatat di aplikasi MC. Order di aplikasi MC sudah masuk finance otomatis.'
};

async function ordRpc(nama, isi) {
  var r = await SB.rpc(nama, isi);
  if (r.error) throw new Error(/fetch/i.test(r.error.message) ? 'Tidak ada koneksi internet' : r.error.message);
  return r.data;
}
function ordHari(n) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + (n || 0) * 864e5)); }
function ordRp(n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); }
function ordStatus(o) { return o.batal ? 'batal' : o.audit_status !== 'belum' ? o.audit_status : o.ada_bukti || o.metode === 'Tunai' ? 'menunggu' : 'belum'; }
function ordBisnis(id) { var b = ((KEUP && KEUP.bisnis) || []).filter(function (x) { return x.id === id; })[0]; return b ? b.nama : 'Bisnis lain'; }
function ordDitolak() { return (ORDERS || []).filter(function (o) { return ordStatus(o) === 'ditolak'; }).length; }

async function muatOrder() {
  ORDERS = await ordRpc('keu_manual_daftar', { p_dari: ordHari(-60), p_sampai: ordHari(60) });
  renderNav();
}

/* ---------- Buat Order ---------- */
function vBuatOrder(app) {
  var f = ORD || (ORD = { bisnis: '', nama: '', wa: '', tanggal: ordHari(), layanan: '', total: 0, metode: 'Transfer', rekening: 'BCA', catatan: '' });
  var card = el('form', { class: 'card ordform', novalidate: '' });
  function isi(label, node) { return el('label', { class: 'field' }, [el('span', { class: 'fl', text: label }), node]); }
  function input(k, attrs) { var i = el('input', Object.assign({ type: 'text', autocomplete: 'off' }, attrs)); i.value = f[k] || ''; i.addEventListener('input', function () { f[k] = i.value; }); return i; }
  function pilihan(opts, kunci, ganti) {
    var w = el('div', { class: 'chips ordpick' });
    opts.forEach(function (o) {
      var b = el('button', { type: 'button', class: f[kunci] === o[0] ? 'on' : '', 'aria-pressed': f[kunci] === o[0], text: o[1], onclick: function () {
        f[kunci] = o[0]; w.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); ganti();
      } });
      w.appendChild(b);
    });
    return w;
  }
  if (f.id) card.appendChild(el('h3', { text: 'Ubah ' + f.nomor, style: 'margin-bottom:12px' }));
  if (f.alasan) card.appendChild(el('div', { class: 'preview bad', style: 'margin-bottom:14px', text: 'Ditolak finance: ' + f.alasan }));

  var info = el('div', { class: 'lockinfo', style: 'margin:0 0 14px' });
  var aktif = KEUP.bisnis.filter(function (b) { return b.aktif || b.id === f.bisnis; });
  card.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'UNTUK BISNIS' }), pilihan(aktif.map(function (b) { return [b.id, b.nama]; }), 'bisnis', segarkan)]));
  card.appendChild(info);
  var iNama = input('nama'), iWa = input('wa', { type: 'tel' }), iTgl = input('tanggal', { type: 'date' }), iLay = input('layanan');
  var iTot = el('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off' });
  iTot.value = f.total ? f.total.toLocaleString('id-ID') : '';
  iTot.addEventListener('input', function () { f.total = Number(iTot.value.replace(/\D/g, '')) || 0; iTot.value = f.total ? f.total.toLocaleString('id-ID') : ''; });
  card.appendChild(isi('NAMA PELANGGAN', iNama));
  card.appendChild(el('div', { class: 'two' }, [isi('NO. WHATSAPP', iWa), isi('TANGGAL ORDER', iTgl)]));
  card.appendChild(isi('LAYANAN / BARANG', iLay));
  card.appendChild(isi('TOTAL (RP)', iTot));
  card.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'PEMBAYARAN' }), pilihan([['Transfer', 'Transfer'], ['QRIS', 'QRIS'], ['Tunai', 'Tunai']], 'metode', segarkan)]));
  var sRek = el('select'); ['BCA', 'Mandiri'].forEach(function (r) { sRek.appendChild(el('option', { value: r, text: r })); }); sRek.value = f.rekening || 'BCA';
  sRek.addEventListener('change', function () { f.rekening = sRek.value; });
  var bRek = isi('MASUK KE REKENING', sRek); card.appendChild(bRek);

  var lBukti = el('span', { class: 'fl' }), kotak = el('span'), berkas = el('input', { type: 'file', accept: 'image/*' });
  function gambar(src) { kotak.textContent = src ? '' : 'Pilih foto bukti'; if (src) kotak.appendChild(el('img', { src: src, alt: 'Bukti pembayaran, klik untuk mengganti' })); }
  berkas.addEventListener('change', function () {
    if (!berkas.files[0]) return;
    ordKecilkan(berkas.files[0]).then(function (b) { f.buktiBaru = b; gambar(b); }, function () { toast('File itu bukan gambar yang bisa dibaca.', true); });
  });
  gambar(f.buktiBaru);
  if (!f.buktiBaru && f.adaBukti) ordRpc('keu_bukti_manual', { p_id: f.id }).then(function (b) { if (!f.buktiBaru) gambar(b); }, function () { kotak.textContent = 'Bukti sudah ada. Klik untuk mengganti'; });
  card.appendChild(el('div', { class: 'field' }, [lBukti, el('label', { class: 'ordunggah' }, [berkas, kotak])]));
  var tCat = el('textarea'); tCat.value = f.catatan || ''; tCat.addEventListener('input', function () { f.catatan = tCat.value; });
  card.appendChild(isi('CATATAN', tCat));

  var simpan = el('button', { type: 'submit', class: 'btn gold', text: f.id ? 'Simpan perubahan' : 'Simpan order' });
  card.appendChild(el('div', { class: 'row-acts' }, [simpan, f.id ? el('button', { type: 'button', class: 'btn ghost', text: 'Tidak jadi mengubah', onclick: function () { ORD = null; TAB = 'ordermanual'; render(); } }) : null]));
  function segarkan() {
    info.style.display = ORD_INFO[f.bisnis] ? '' : 'none'; info.textContent = ORD_INFO[f.bisnis] || '';
    bRek.style.display = f.metode === 'Transfer' ? '' : 'none';
    lBukti.textContent = f.metode === 'Tunai' ? 'BUKTI (BOLEH KOSONG)' : 'BUKTI PEMBAYARAN';
  }
  segarkan();
  card.addEventListener('submit', function (e) { e.preventDefault(); kirim(false); });
  async function kirim(abaikan) {
    var kurang = !f.bisnis ? ['Pilih bisnisnya dulu.'] : !f.nama.trim() ? ['Isi nama pelanggan.', iNama] : !f.tanggal ? ['Isi tanggal order.', iTgl] : !f.layanan.trim() ? ['Isi layanan atau barangnya.', iLay] : !f.total ? ['Isi totalnya.', iTot] : null;
    if (kurang) { toast(kurang[0], true); if (kurang[1]) kurang[1].focus(); return; }
    simpan.disabled = true; toast('Menyimpan…');
    try {
      var d = { id: f.id || '', bisnis_id: f.bisnis, tanggal: f.tanggal, nama: f.nama, wa: f.wa || '', layanan: f.layanan, total: f.total, metode: f.metode, rekening: f.metode === 'Transfer' ? f.rekening || 'BCA' : '', catatan: f.catatan || '', abaikan_dobel: !!abaikan };
      if (f.buktiBaru) d.bukti = f.buktiBaru;
      var h = await ordRpc('keu_manual_simpan', { d: d });
      if (h.dobel) {
        simpan.disabled = false;
        if (confirm('Order ini mungkin sudah ada: ' + h.dobel + ' punya nama, tanggal, dan total yang sama.\n\nTetap simpan?')) return kirim(true);
        return toast('Order belum disimpan.');
      }
      var lengkap = f.buktiBaru || f.adaBukti || f.metode === 'Tunai';
      ORD = null; ORDERS = null; ORD_F = { st: '', q: '' }; TAB = 'ordermanual'; render(); window.scrollTo(0, 0);
      toast(h.nomor + (lengkap ? ' tersimpan dan masuk ke finance ✓' : ' tersimpan. Bukti belum ada.'));
    } catch (e) { simpan.disabled = false; toast(errMsg(e), true); }
  }
  app.appendChild(card);
}
function ordKecilkan(file) {
  return new Promise(function (ok, no) {
    var u = URL.createObjectURL(file), i = new Image();
    i.onload = function () {
      var k = Math.min(1, 1400 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.72));
    };
    i.onerror = function () { URL.revokeObjectURL(u); no(); }; i.src = u;
  });
}

/* ---------- Order Manual ---------- */
function vOrderManual(app) {
  var isi = el('div'); app.appendChild(isi);
  if (ORDERS) gambarOrder(isi); else isi.appendChild(el('div', { class: 'loading', text: 'Memuat order…' }));
  muatOrder().then(function () { if (isi.isConnected && !isi.contains(document.activeElement)) gambarOrder(isi); }, function (e) { isi.innerHTML = ''; isi.appendChild(el('div', { class: 'card red', text: 'Gagal memuat order: ' + errMsg(e) })); });
}
function gambarOrder(isi) {
  isi.innerHTML = '';
  var chips = el('div', { class: 'chips' }), kartu = el('div', { class: 'cards ordcards' }), cari = el('input', { type: 'text', placeholder: 'Cari nama, nomor, atau nominal', 'aria-label': 'Cari order' });
  cari.value = ORD_F.q; cari.addEventListener('input', function () { ORD_F.q = cari.value; daftar(); });
  isi.appendChild(el('div', { class: 'filters' }, [el('button', { class: 'btn gold', text: '+ Buat order', onclick: function () { ORD = null; TAB = 'buatorder'; render(); window.scrollTo(0, 0); } }), chips, cari]));
  isi.appendChild(kartu);
  function daftar() {
    var q = ORD_F.q.trim().toLowerCase();
    var a = ORDERS.filter(function (o) { return !q || [o.nomor, o.nama, o.wa, o.layanan, o.total, ordBisnis(o.bisnis_id)].join(' ').toLowerCase().indexOf(q) >= 0; });
    chips.innerHTML = '';
    [['', 'Semua'], ['menunggu', 'Menunggu finance'], ['belum', 'Belum ada bukti'], ['ditolak', 'Ditolak'], ['disetujui', 'Disetujui']].forEach(function (s) {
      var n = s[0] ? a.filter(function (o) { return ordStatus(o) === s[0]; }).length : a.length;
      chips.appendChild(el('button', { class: ORD_F.st === s[0] ? 'on' : '', text: s[1] + ' ' + n, onclick: function () { ORD_F.st = s[0]; daftar(); } }));
    });
    a = a.filter(function (o) { return !ORD_F.st || ordStatus(o) === ORD_F.st; }).sort(function (x, y) { return (x.batal ? 1 : 0) - (y.batal ? 1 : 0) || y.tanggal.localeCompare(x.tanggal) || y.nomor.localeCompare(x.nomor); });
    kartu.innerHTML = '';
    if (!a.length) kartu.appendChild(el('div', { class: 'card muted', text: ORDERS.length ? 'Tidak ada order yang cocok.' : 'Belum ada order manual. Tekan "+ Buat order".' }));
    a.forEach(function (o) {
      var st = ordStatus(o), bisa = st !== 'disetujui' && st !== 'batal';
      kartu.appendChild(el('div', { class: 'card' + (st === 'batal' ? ' off' : '') }, [
        el('div', { class: 'head' }, [el('span', { class: 'tag', text: ordBisnis(o.bisnis_id) }), el('span', { class: 'pill ' + ORD_ST[st][1], text: ORD_ST[st][0] })]),
        el('div', { class: 'ordtotal', text: ordRp(o.total) }), el('div', { class: 'title', text: o.nama }),
        el('div', { class: 'muted', text: o.layanan }),
        el('div', { class: 'muted', text: fmtDate(o.tanggal) + ' · ' + o.nomor + ' · ' + o.metode + (o.rekening ? ' ' + o.rekening : '') }),
        el('div', { class: 'muted', text: 'Dicatat ' + (o.admin || '-') }),
        o.catatan ? el('div', { class: 'rc-note', style: 'margin-top:6px', text: o.catatan }) : null,
        st === 'ditolak' ? el('div', { class: 'preview bad', text: 'Ditolak ' + (o.audit_oleh || 'finance') + ': ' + (o.audit_catatan || '-') }) : null,
        el('div', { class: 'row-acts' }, [
          bisa ? el('button', { class: 'btn', text: st === 'belum' ? 'Unggah bukti / ubah' : 'Ubah', onclick: function () { ubahOrder(o); } }) : null,
          o.ada_bukti ? el('button', { class: 'btn ghost', text: 'Lihat bukti', onclick: function () { lihatBuktiOrder(o); } }) : null,
          bisa ? el('button', { class: 'btn ghost danger', text: 'Batalkan', onclick: function () { batalOrder(o); } }) : null])
      ]));
    });
  }
  daftar();
}
function ubahOrder(o) {
  ORD = { id: o.id, nomor: o.nomor, bisnis: o.bisnis_id, nama: o.nama, wa: o.wa || '', tanggal: o.tanggal, layanan: o.layanan, total: Number(o.total), metode: o.metode, rekening: o.rekening || 'BCA', catatan: o.catatan || '', adaBukti: o.ada_bukti, alasan: o.audit_status === 'ditolak' ? o.audit_catatan : '' };
  TAB = 'buatorder'; render(); window.scrollTo(0, 0);
}
async function batalOrder(o) {
  if (!confirm('Batalkan ' + o.nomor + ' atas nama ' + o.nama + '? Order ini tidak akan dihitung lagi.')) return;
  try { await ordRpc('keu_manual_batal', { p_id: o.id }); ORDERS = null; if (TAB === 'ordermanual') render(); toast('Order dibatalkan'); } catch (e) { toast(errMsg(e), true); }
}
function lihatBuktiOrder(o) {
  var isi = el('div', { class: 'ordbukti', text: 'Memuat bukti…' });
  function tutup() { ov.remove(); document.documentElement.classList.remove('no-scroll'); }
  var ov = el('div', { class: 'overlay', onclick: function (e) { if (e.target === ov) tutup(); } }, [el('div', { class: 'card modal' }, [el('div', { class: 'modal-head' }, [el('h3', { text: o.nama + ' · ' + ordRp(o.total) }), el('button', { class: 'x', text: '✕', title: 'Tutup', onclick: tutup })]), isi])]);
  document.body.appendChild(ov); document.documentElement.classList.add('no-scroll');
  ordRpc('keu_bukti_manual', { p_id: o.id }).then(function (b) { isi.textContent = ''; isi.appendChild(el('img', { src: b, alt: 'Bukti pembayaran ' + o.nama })); }, function (e) { isi.textContent = 'Bukti gagal dimuat. ' + errMsg(e); });
}
