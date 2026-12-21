/* Aventra Agenda · Anggota (khusus admin): akun per divisi, daftar divisi, riwayat perubahan */
var MEMBERS = [], CHANGES = [];

async function loadMembers() {
  var m = await SB.from('ag_members').select('*').eq('org_id', ORG.org_id).order('role').order('nama');
  MEMBERS = m.data || [];
  var c = await SB.from('ag_change_log').select('*').eq('org_id', ORG.org_id).order('at', { ascending: false }).limit(60);
  CHANGES = c.data || [];
}

function vAnggota(app) {
  if (!isAdmin()) { app.appendChild(el('div', { class: 'card muted', text: 'Menu ini khusus admin.' })); return; }
  var holder = el('div', null, [el('div', { class: 'loading', text: 'Memuat anggota…' })]);
  app.appendChild(holder);
  loadMembers().then(function () { holder.innerHTML = ''; drawAnggota(holder); });
}

function drawAnggota(app) {
  var top = el('div', { class: 'remtop' }, [el('button', { class: 'btn gold', text: '+ Tambah anggota', onclick: function () { memberForm(); } })]);
  app.appendChild(top);
  app.appendChild(el('p', { class: 'muted', style: 'margin:-6px 0 14px', text: 'Setelah ditambahkan, anggota membuka halaman ini lalu memilih "Buat akun" dengan email yang sama untuk membuat password sendiri.' }));
  var wrap = el('div', { class: 'cards' });
  MEMBERS.forEach(function (m) {
    wrap.appendChild(el('div', { class: 'card pc' + (m.aktif ? '' : ' off') }, [
      el('div', { class: 'head' }, [el('span', { class: 'tag', text: m.role === 'admin' ? 'Admin' : 'Anggota' }), el('span', { class: 'pill ' + (m.aktif ? 's-ok' : 's-bad'), text: m.aktif ? 'Aktif' : 'Nonaktif' })]),
      el('div', { class: 'title', text: m.nama || m.email }),
      el('div', { class: 'muted', style: 'margin:-6px 0 10px', text: (m.jabatan ? m.jabatan + ' · ' : '') + m.email }),
      el('div', { class: 'goals' }, (m.divisi.length ? m.divisi : ['Belum ada divisi']).map(function (x) { return el('span', { class: 'gchip' + (m.divisi.length ? '' : ' none'), text: x }); })),
      el('div', { class: 'row-acts' }, [el('button', { class: 'btn ghost', text: 'Ubah', onclick: function () { memberForm(m); } })])
    ]));
  });
  app.appendChild(wrap);

  // suara bawaan organisasi
  var sc = el('div', { class: 'card', style: 'margin-top:18px' }, [el('h3', { text: 'Suara pengingat' }), el('p', { class: 'hint', text: 'Suara bawaan untuk semua pengingat di web dan aplikasi Windows. Suara khusus bisa dipilih per pengingat saat membuat atau mengubahnya.' })]);
  var sl = el('div', { class: 'soundlist' });
  Sched.SOUNDS.forEach(function (sd) {
    var on = (ORG.org_sound || 'bawaan') === sd[0];
    sl.appendChild(el('div', { class: 'sounditem' + (on ? ' on' : '') }, [
      el('button', { class: 'play', title: 'Dengar', text: '▶', onclick: function () { playSound(sd[0]); } }),
      el('b', { text: sd[1] }),
      on ? el('span', { class: 'pill s-ok', text: '✓ Dipakai' }) : el('button', { class: 'btn ghost', text: 'Pakai', onclick: function () { saveOrgSound(sd[0]); } })
    ]));
  });
  sc.appendChild(sl);
  app.appendChild(sc);

  // divisi organisasi
  var dv = el('div', { class: 'card', style: 'margin-top:18px' }, [el('h3', { text: 'Divisi' }), el('p', { class: 'hint', text: 'Daftar divisi dipakai untuk akun anggota dan tujuan pengingat.' })]);
  var chips = el('div', { class: 'goals' });
  (ORG.org_divisi || []).forEach(function (x) {
    chips.appendChild(el('span', { class: 'gchip' }, [x + ' ', el('button', { class: 'gedit', text: '✕', title: 'Hapus divisi', onclick: function () { saveDivisi(ORG.org_divisi.filter(function (y) { return y !== x; })); } })]));
  });
  var nd = el('input', { type: 'text', placeholder: 'Nama divisi baru' });
  dv.appendChild(chips);
  dv.appendChild(el('div', { class: 'saverow', style: 'margin-top:12px' }, [nd, el('button', { class: 'btn', text: '+ Tambah divisi', onclick: function () { var t = nd.value.trim(); if (t && ORG.org_divisi.indexOf(t) < 0) saveDivisi(ORG.org_divisi.concat([t])); } })]));
  app.appendChild(dv);

  // riwayat perubahan
  var lc = el('div', { class: 'card', style: 'margin-top:18px' }, [el('h3', { text: 'Riwayat perubahan data' }), el('p', { class: 'hint', text: '60 perubahan terakhir di Program Kerja, lengkap dengan siapa yang mengubah.' })]);
  var list = el('div', { class: 'list' });
  if (!CHANGES.length) list.appendChild(el('div', { class: 'muted', text: 'Belum ada perubahan.' }));
  CHANGES.forEach(function (c) {
    list.appendChild(el('div', { class: 'it' }, [
      el('div', null, [el('b', { text: c.kolom + ' · ' + c.tbl }), el('small', { text: (c.lama ? '"' + String(c.lama).slice(0, 60) + '" → ' : '') + '"' + String(c.baru || '').slice(0, 80) + '"' })]),
      el('small', { style: 'text-align:right;white-space:nowrap' }, [c.oleh || '', el('br'), new Date(c.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })])
    ]));
  });
  lc.appendChild(list);
  app.appendChild(lc);
}

async function saveOrgSound(id) {
  var res = await SB.from('ag_orgs').update({ sound: id }).eq('id', ORG.org_id);
  if (res.error) { toast('Gagal: ' + errMsg(res.error), true); return; }
  ORG.org_sound = id; toast('Suara bawaan: ' + Sched.soundInfo(id)[1] + ' ✓'); playSound(id); render();
}
async function saveDivisi(list) {
  var res = await SB.from('ag_orgs').update({ divisi: list }).eq('id', ORG.org_id);
  if (res.error) { toast('Gagal: ' + errMsg(res.error), true); return; }
  ORG.org_divisi = list; toast('Divisi diperbarui ✓'); render();
}

function memberForm(m) {
  var editing = !!m;
  var x = Object.assign({ role: 'anggota', divisi: [], aktif: true }, m || {});
  var sel = x.divisi.slice(), role = x.role;
  var ov = el('div', { class: 'overlay' }), box = el('div', { class: 'card modal' });
  ov.appendChild(box);
  function close() { ov.remove(); document.documentElement.classList.remove('no-scroll'); }
  ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
  var fEmail = el('input', { type: 'email', placeholder: 'nama@klinklin.co.id' }); fEmail.value = x.email || '';
  if (editing) fEmail.setAttribute('disabled', 'disabled');
  var fNama = el('input', { type: 'text', placeholder: 'Nama' }); fNama.value = x.nama || '';
  var fJab = el('input', { type: 'text', placeholder: 'contoh: Head Digital Marketing', list: 'jabList' }); fJab.value = x.jabatan || '';
  var jabList = el('datalist', { id: 'jabList' }), jabSeen = {};
  MEMBERS.map(function (mm) { return mm.jabatan; }).concat([].concat(D.program || [], D.goals || [], D.steps || []).map(function (rw) { return v(rw, 'PIC'); }))
    .forEach(function (j) { String(j || '').split(/\s*(?:,|\/|&|\+|;)\s*/).forEach(function (t) { t = t.trim(); if (t && !jabSeen[t.toLowerCase()]) { jabSeen[t.toLowerCase()] = 1; jabList.appendChild(el('option', { value: t })); } }); });
  var pick = el('div', { class: 'gpick' });
  (ORG.org_divisi || []).forEach(function (dv) {
    var b = el('button', { type: 'button', class: sel.indexOf(dv) >= 0 ? 'on' : '', text: dv, onclick: function () { var i = sel.indexOf(dv); if (i >= 0) sel.splice(i, 1); else sel.push(dv); b.classList.toggle('on'); } });
    pick.appendChild(b);
  });
  var self = editing && x.email === ME.email.toLowerCase();
  var fAktif = el('input', { type: 'checkbox' }); fAktif.checked = x.aktif; if (self) fAktif.setAttribute('disabled', 'disabled');
  var saveBtn = el('button', { class: 'btn gold', text: 'Simpan' });
  saveBtn.addEventListener('click', async function () {
    var o = { org_id: ORG.org_id, email: fEmail.value.trim().toLowerCase(), nama: fNama.value.trim() || null, jabatan: fJab.value.trim() || null, divisi: sel, role: role, aktif: fAktif.checked };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) { toast('Email tidak valid.', true); return; }
    if (role !== 'admin' && !sel.length) { toast('Pilih minimal satu divisi.', true); return; }
    saveBtn.disabled = true;
    var res = editing ? await SB.from('ag_members').update({ nama: o.nama, jabatan: o.jabatan, divisi: o.divisi, role: o.role, aktif: o.aktif }).eq('id', x.id) : await SB.from('ag_members').insert(o);
    saveBtn.disabled = false;
    if (res.error) { toast(/duplicate|unique/i.test(res.error.message) ? 'Email ini sudah terdaftar.' : 'Gagal: ' + errMsg(res.error), true); return; }
    toast('Anggota disimpan ✓'); close(); render();
  });
  var delBtn = editing && !self ? el('button', { class: 'btn ghost danger', text: 'Hapus', onclick: async function () {
    if (!confirm('Hapus ' + (x.nama || x.email) + ' dari ' + ORG.nama + '?')) return;
    var res = await SB.from('ag_members').delete().eq('id', x.id);
    if (res.error) toast('Gagal: ' + errMsg(res.error), true); else { toast('Dihapus'); close(); render(); }
  } }) : null;
  box.appendChild(el('div', { class: 'modal-head' }, [el('h3', { text: editing ? 'Ubah anggota' : 'Tambah anggota' }), el('button', { class: 'x', text: '✕', onclick: close })]));
  box.appendChild(el('div', { class: 'two' }, [el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'EMAIL' }), fEmail]), el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'NAMA' }), fNama])]));
  box.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'JABATAN (DIPAKAI UNTUK SAPAAN & PIC PROGRAM/GOALS)' }), fJab, jabList,
    el('div', { class: 'muted', style: 'font-size:12px;margin-top:4px', text: 'Program, goals & langkah kerja yang PIC-nya jabatan ini (atau nama orang ini) otomatis masuk ke agendanya.' })]));
  box.appendChild(el('span', { class: 'fl', text: 'PERAN' }));
  box.appendChild(self ? el('p', { class: 'muted', text: 'Admin (peran sendiri tidak bisa diubah)' }) : segment([['Anggota', 's-wait'], ['Admin', 's-run']], role === 'admin' ? 'Admin' : 'Anggota', function (lbl) { role = lbl === 'Admin' ? 'admin' : 'anggota'; }));
  box.appendChild(el('div', { class: 'field' }, [el('span', { class: 'fl', text: 'DIVISI (BISA LEBIH DARI SATU)' }), pick]));
  box.appendChild(el('label', { class: 'checkl' }, [fAktif, ' Akun aktif']));
  box.appendChild(el('div', { class: 'row-acts', style: 'justify-content:flex-end' }, [delBtn, el('button', { class: 'btn ghost', text: 'Batal', onclick: close }), saveBtn]));
  document.body.appendChild(ov);
  document.documentElement.classList.add('no-scroll');
}
