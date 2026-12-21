/* Aventra Agenda · tampilan Program Kerja (Raker) — dipindahkan dari web app Google Apps Script */
/* ---------- komponen ---------- */
function ring(pct, size, stroke, color, track) {
  var r = (size - stroke) / 2, c = 2 * Math.PI * r, ns = 'http://www.w3.org/2000/svg';
  var s = document.createElementNS(ns, 'svg'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
  function circ(col, dash) { var e = document.createElementNS(ns, 'circle'); e.setAttribute('cx', size / 2); e.setAttribute('cy', size / 2); e.setAttribute('r', r); e.setAttribute('fill', 'none'); e.setAttribute('stroke', col); e.setAttribute('stroke-width', stroke); e.setAttribute('stroke-linecap', 'round'); if (dash != null) { e.setAttribute('stroke-dasharray', dash + ' ' + c); e.setAttribute('transform', 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'); } s.appendChild(e); }
  circ(track || 'rgba(255,255,255,.14)'); circ(color || '#D4B57A', Math.max(0.001, c * pct / 100));
  var t = document.createElementNS(ns, 'text'); t.setAttribute('x', '50%'); t.setAttribute('y', '50%'); t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'central');
  t.setAttribute('font-family', 'Fraunces, Georgia, serif'); t.setAttribute('font-size', size * 0.24); t.setAttribute('font-weight', '600'); t.setAttribute('fill', track ? '#14173F' : '#fff'); t.textContent = Math.round(pct) + '%'; s.appendChild(t);
  return s;
}
function donut(parts, size) {
  var ns = 'http://www.w3.org/2000/svg', tot = parts.reduce(function (a, p) { return a + p[1]; }, 0) || 1, r = size / 2 - 14, c = 2 * Math.PI * r, off = 0;
  var s = document.createElementNS(ns, 'svg'); s.setAttribute('width', size); s.setAttribute('height', size);
  var bg = document.createElementNS(ns, 'circle'); bg.setAttribute('cx', size / 2); bg.setAttribute('cy', size / 2); bg.setAttribute('r', r); bg.setAttribute('fill', 'none'); bg.setAttribute('stroke', '#EEEFF4'); bg.setAttribute('stroke-width', 22); s.appendChild(bg);
  parts.forEach(function (p) { if (!p[1]) return; var e = document.createElementNS(ns, 'circle'); e.setAttribute('cx', size / 2); e.setAttribute('cy', size / 2); e.setAttribute('r', r); e.setAttribute('fill', 'none'); e.setAttribute('stroke', p[2]); e.setAttribute('stroke-width', 22);
    e.setAttribute('stroke-dasharray', (c * p[1] / tot) + ' ' + c); e.setAttribute('stroke-dashoffset', -off); e.setAttribute('transform', 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'); off += c * p[1] / tot; s.appendChild(e); });
  return s;
}
function tile(lab, val, sub, dotColor, cls) {
  return el('div', { class: 'card tile ' + (cls || 's3') }, [el('div', { class: 'lab' }, [dotColor ? el('span', { class: 'dot', style: 'background:' + dotColor }) : null, lab]), el('div', { class: 'val', text: String(val) }), el('div', { class: 'sub', text: sub || '' })]);
}
function barRow(label, right, pct, gold) {
  return el('div', { class: 'brow' }, [el('div', { class: 'h' }, [el('b', { text: label }), el('span', { text: right })]), el('div', { class: 'track' + (gold ? ' gold' : '') }, [el('i', { style: 'width:' + Math.max(0, Math.min(100, pct)) + '%' })])]);
}
function segment(opts, current, onPick) {
  var wrap = el('div', { class: 'seg' });
  opts.forEach(function (o) {
    var b = el('button', { class: (o[0] === current ? 'on ' : '') + o[1], text: o[0], onclick: function () { wrap.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); onPick(o[0]); } });
    wrap.appendChild(b);
  });
  return wrap;
}
function goalEditor(key, r) {
  var box = el('div'), editing = false;
  function draw() {
    box.innerHTML = '';
    var gs = goalsOf(r), line = el('div', { class: 'goals' });
    if (!gs.length) line.appendChild(el('span', { class: 'gchip none', text: 'Belum diberi label goals' }));
    gs.forEach(function (g) { line.appendChild(el('span', { class: 'gchip' + (g === NONE ? ' none' : ''), text: g === NONE ? g : '◆ ' + g })); });
    line.appendChild(el('button', { class: 'gedit', text: editing ? 'Selesai' : 'Ubah label', onclick: function () { editing = !editing; draw(); } }));
    box.appendChild(line);
    if (editing) {
      var pick = el('div', { class: 'gpick' });
      GOALS.concat([NONE]).forEach(function (g) {
        var on = gs.indexOf(g) >= 0;
        pick.appendChild(el('button', { class: (on ? 'on' : '') + (g === NONE ? ' none' : ''), text: g, onclick: function () {
          var cur = goalsOf(r);
          if (g === NONE) cur = on ? [] : [NONE];
          else { cur = cur.filter(function (x) { return x !== NONE; }); if (on) cur = cur.filter(function (x) { return x !== g; }); else cur.push(g); cur.sort(function (a, b) { return GOALS.indexOf(a) - GOALS.indexOf(b); }); }
          var val = cur.join(', '); setv(r, 'Goals didukung', val); save(key, r, 'Goals didukung', val); draw();
        } }));
      });
      box.appendChild(pick);
    }
  }
  draw();
  return box;
}
function progressInput(key, r, header) {
  var val = num(v(r, header));
  var range = el('input', { type: 'range', min: 0, max: 100, step: 5, value: val });
  var n = el('input', { type: 'number', min: 0, max: 100, value: val });
  function commit(x) { x = Math.max(0, Math.min(100, Math.round(num(x)))); range.value = x; n.value = x; setv(r, header, x, String(x)); save(key, r, header, x); }
  range.addEventListener('input', function () { n.value = range.value; });
  range.addEventListener('change', function () { commit(range.value); });
  n.addEventListener('change', function () { commit(n.value); });
  return el('div', null, [el('span', { class: 'fl', text: 'PROGRES' }), el('div', { class: 'prog' }, [range, n]),
    el('div', { class: 'quick' }, [0, 25, 50, 75, 100].map(function (q) { return el('button', { text: q + '%', onclick: function () { commit(q); } }); }))]);
}
function textInput(key, r, header, label, multiline, type, placeholder) {
  var inp = multiline ? el('textarea', { placeholder: placeholder || 'Tulis catatan…' }) : el('input', { type: type || 'text', placeholder: placeholder || '' });
  inp.value = v(r, header) || '';
  inp.addEventListener('change', function () { setv(r, header, inp.value, type === 'date' ? fmtDate(inp.value) : null); save(key, r, header, inp.value); });
  return el('div', null, [label ? el('span', { class: 'fl', text: label.toUpperCase() }) : null, inp]);
}
function monthSelect(key, r, header, label) {
  var s = el('select'); s.appendChild(el('option', { value: '', text: '—' }));
  BULAN.forEach(function (b, i) { var o = el('option', { value: i + 1, text: b }); if (num(v(r, header)) === i + 1) o.selected = true; s.appendChild(o); });
  s.addEventListener('change', function () { setv(r, header, s.value ? Number(s.value) : ''); save(key, r, header, s.value); });
  return el('div', null, [el('label', { text: label.toUpperCase() }), s]);
}
function saveField(key, r, header, label, placeholder) {
  var inp = el('input', { type: 'text', placeholder: placeholder || '' }); inp.value = v(r, header) || '';
  var btn = el('button', { class: 'btn', text: 'Simpan' });
  var st = el('div', { class: 'muted', style: 'margin-top:6px', text: v(r, header) ? '✓ Tersimpan: ' + v(r, header) : 'Belum diisi' });
  function go() { setv(r, header, inp.value); save(key, r, header, inp.value, function () { st.textContent = inp.value ? '✓ Tersimpan: ' + inp.value : 'Belum diisi'; }); }
  btn.addEventListener('click', go); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  return el('div', null, [el('span', { class: 'fl', text: label.toUpperCase() }), el('div', { class: 'saverow' }, [inp, btn]), st]);
}
function divisiList() { var a = []; D.program.forEach(function (r) { var x = d(r, 'Divisi'); if (x && a.indexOf(x) < 0) a.push(x); }); return a; }
function picOf(div) { var r = D.program.filter(function (x) { return d(x, 'Divisi') === div; })[0]; return r ? d(r, 'PIC') : ''; }
function inProgram2027(name) { return D.program.some(function (r) { return d(r, 'Program').trim().toLowerCase() === String(name).trim().toLowerCase(); }); }

/* ---------- Ringkasan ---------- */
function vRingkasan(app) {
  var P = D.program, n = P.length;
  var cnt = function (s) { return P.filter(function (r) { return (d(r, 'Status') || 'Belum mulai') === s; }).length; };
  var avg = n ? P.reduce(function (a, r) { return a + num(v(r, 'Progres (%)')); }, 0) / n : 0;
  var g = el('div', { class: 'g' });
  var hero = el('div', { class: 'card hero s6' }, [ring(avg, 128, 12), el('div', null, [
    el('div', { class: 'big', text: 'Progres Raker 2027' }),
    el('div', { style: 'font-family:Fraunces,Georgia,serif;font-size:26px;font-weight:600;margin-top:6px', text: cnt('Selesai') + ' dari ' + n + ' program selesai' }),
    el('div', { class: 'line', text: 'Rata-rata progres seluruh program. ' + cnt('Berjalan') + ' program sedang berjalan dan ' + cnt('Tertunda') + ' tertunda.' })
  ])]);
  g.appendChild(hero);
  var soon = upcoming(30).length;
  g.appendChild(tile('Program kerja', n, divisiList().length + ' divisi', '#1E2266'));
  g.appendChild(tile('Tenggat 30 hari', soon, soon ? 'perlu dipantau' : 'tidak ada tenggat dekat', '#B8924A'));

  // per divisi
  var pd = el('div', { class: 'card s7' }, [el('h3', { text: 'Progres per divisi' }), el('p', { class: 'hint', text: 'Rata-rata progres dan jumlah program selesai.' })]);
  divisiList().forEach(function (dv) {
    var rows = P.filter(function (r) { return d(r, 'Divisi') === dv; });
    var a = rows.reduce(function (s, r) { return s + num(v(r, 'Progres (%)')); }, 0) / rows.length;
    var done = rows.filter(function (r) { return d(r, 'Status') === 'Selesai'; }).length;
    pd.appendChild(barRow(dv, done + '/' + rows.length + ' selesai · ' + Math.round(a) + '%', a));
  });
  g.appendChild(pd);
  // status donut
  var parts = [['Belum mulai', cnt('Belum mulai'), '#C9CBDD'], ['Berjalan', cnt('Berjalan'), '#2F5BB7'], ['Selesai', cnt('Selesai'), '#2E7D57'], ['Tertunda', cnt('Tertunda'), '#C0504A']];
  var leg = el('div', { style: 'flex:1;min-width:160px' }, parts.map(function (p) {
    return el('div', { class: 'brow', style: 'margin:8px 0' }, [el('div', { class: 'h' }, [el('b', null, [el('span', { class: 'dot', style: 'display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px;background:' + p[2] }), p[0]]), el('span', { text: p[1] + ' program' })])]);
  }));
  g.appendChild(el('div', { class: 'card s5' }, [el('h3', { text: 'Status program' }), el('p', { class: 'hint', text: 'Sebaran status ' + n + ' program 2027.' }),
    el('div', { style: 'display:flex;align-items:center;gap:22px;flex-wrap:wrap' }, [donut(parts, 170), leg])]));

  // dukungan goals
  var gc = el('div', { class: 'card s7' }, [el('h3', { text: 'Dukungan program terhadap Goals 2027' }), el('p', { class: 'hint', text: 'Jumlah program yang mendukung setiap goal dan rata-rata progresnya.' })]);
  GOALS.forEach(function (gl) {
    var rows = P.filter(function (r) { return goalsOf(r).indexOf(gl) >= 0; });
    var a = rows.length ? rows.reduce(function (s, r) { return s + num(v(r, 'Progres (%)')); }, 0) / rows.length : 0;
    gc.appendChild(barRow(gl, rows.length ? rows.length + ' program · ' + Math.round(a) + '%' : 'Belum ada program pendukung', a, true));
  });
  var none = P.filter(function (r) { var x = goalsOf(r); return !x.length || x.indexOf(NONE) >= 0; }).length;
  gc.appendChild(el('div', { class: 'muted', style: 'margin-top:10px' }, [el('span', { class: none ? 'red' : 'green', text: none + ' program' }), ' tidak mendukung goals 2027 atau belum diberi label.']));
  g.appendChild(gc);
  // tenggat terdekat
  var up = upcoming(3650).slice(0, 5);
  var tl = el('div', { class: 'card s5' }, [el('h3', { text: 'Tenggat terdekat' }), el('p', { class: 'hint', text: 'Program yang belum selesai, urut dari tenggat paling dekat.' })]);
  var list = el('div', { class: 'list' });
  if (!up.length) list.appendChild(el('div', { class: 'muted', text: 'Belum ada tenggat yang diisi.' }));
  up.forEach(function (x) { list.appendChild(el('div', { class: 'it' }, [el('div', null, [el('b', { text: d(x.r, 'Program') }), el('small', { text: d(x.r, 'Divisi') })]), el('span', { class: 'pill ' + (x.days < 0 ? 's-bad' : x.days <= 30 ? 's-run' : 's-wait'), text: x.days < 0 ? 'Lewat ' + (-x.days) + ' hari' : fmtDate(v(x.r, 'Tenggat')) })])); });
  tl.appendChild(list); g.appendChild(tl);

  // goals / kpi / p26
  var go = el('div', { class: 'card s4' }, [el('h3', { text: 'Goals 2027' }), el('p', { class: 'hint', text: 'Status dan progres goals perusahaan.' })]);
  D.goals.forEach(function (r) { go.appendChild(barRow(d(r, 'Goals 2027'), (d(r, 'Status') || 'Belum mulai') + ' · ' + num(v(r, 'Progres (%)')) + '%', num(v(r, 'Progres (%)')), true)); });
  g.appendChild(go);
  var kg = kpiGroups();
  var kc = el('div', { class: 'card s4' }, [el('h3', { text: 'KPI Office' }), el('p', { class: 'hint', text: kg.length ? 'Skor tertimbang KPI setiap jabatan.' : 'Belum ada KPI.' })]);
  kg.forEach(function (x) { kc.appendChild(barRow(x.jab, x.sk.filled ? x.sk.score.toFixed(1) + '%' : 'Belum diisi', Math.min(100, x.sk.score), x.sk.score < 80)); });
  kc.appendChild(el('button', { class: 'btn ghost', style: 'margin-top:8px', text: 'Buka KPI Office →', onclick: function () { TAB = 'kpi'; render(); window.scrollTo(0, 0); } }));
  g.appendChild(kc);
  var c26 = function (x) { return D.p26.filter(function (r) { return d(r, 'Lanjut ke 2027?') === x; }).length; };
  var und = D.p26.length - c26('Lanjut') - c26('Lanjut dengan revisi') - c26('Tidak');
  g.appendChild(el('div', { class: 'card s4' }, [el('h3', { text: 'Keputusan program 2026' }), el('p', { class: 'hint', text: D.p26.length + ' program 2026 untuk diputuskan.' }),
    barRow('Lanjut', c26('Lanjut') + ' program', c26('Lanjut') / D.p26.length * 100), barRow('Lanjut dengan revisi', c26('Lanjut dengan revisi') + ' program', c26('Lanjut dengan revisi') / D.p26.length * 100),
    barRow('Tidak dilanjutkan', c26('Tidak') + ' program', c26('Tidak') / D.p26.length * 100), barRow('Belum diputuskan', und + ' program', und / D.p26.length * 100, true)]));
  app.appendChild(g);
}
function upcoming(withinDays) {
  var today = new Date(); today.setHours(0, 0, 0, 0);
  return D.program.filter(function (r) { return v(r, 'Tenggat') && d(r, 'Status') !== 'Selesai'; }).map(function (r) {
    var p = String(v(r, 'Tenggat')).split('-'); var dt = new Date(+p[0], +p[1] - 1, +p[2]); return { r: r, days: Math.round((dt - today) / 864e5) };
  }).filter(function (x) { return x.days <= withinDays; }).sort(function (a, b) { return a.days - b.days; });
}

/* ---------- Jadwal ---------- */
function vJadwal(app) {
  var card = el('div', { class: 'card' });
  card.appendChild(el('div', { class: 'legend' }, [
    el('span', null, [el('i', { style: 'background:linear-gradient(90deg,#B8924A,#D4B57A)' }), 'Renstra 2027']),
    el('span', null, [el('i', { style: 'background:#1E2266' }), 'Belum mulai']), el('span', null, [el('i', { style: 'background:#2F5BB7' }), 'Berjalan']),
    el('span', null, [el('i', { style: 'background:#2E7D57' }), 'Selesai']), el('span', null, [el('i', { style: 'background:#C0504A' }), 'Tertunda']),
    el('span', null, [el('i', { style: 'background:#7F84C2' }), 'Renja']), el('span', null, [el('i', { style: 'background:#fff;border:1.5px dashed #8C8EA3' }), 'Ditunda']),
    el('span', null, [el('i', { style: 'width:10px;height:10px;transform:rotate(45deg);background:#B8924A' }), 'Tenggat'])
  ]));
  var gt = el('div', { class: 'gt' });
  gt.appendChild(el('div', { class: 'gr hdr' }, [el('div', { class: 'gl muted', text: 'Program / sasaran' }), el('div', { class: 'months' }, BULAN.map(function (b) { return el('div', { text: b }); }))]));
  function row(label, sub, start, end, cls, text, fillPct, deadline) {
    var trk = el('div', { class: 'trk' });
    if (start && end) {
      var b = el('div', { class: 'bar ' + cls, style: 'left:calc(' + ((start - 1) / 12 * 100) + '% + 3px);width:calc(' + ((end - start + 1) / 12 * 100) + '% - 6px)', title: label });
      if (fillPct) b.appendChild(el('span', { class: 'fill', style: 'width:' + fillPct + '%' }));
      b.appendChild(el('span', { style: 'position:relative', text: text || '' }));
      trk.appendChild(b);
    } else trk.appendChild(el('span', { class: 'muted', style: 'position:absolute;left:8px;top:10px;font-size:12px', text: 'Belum dijadwalkan — isi bulan mulai & selesai di tab Program 2027' }));
    if (deadline) {
      var p = String(deadline).split('-');
      if (+p[0] === 2027) { var dim = new Date(2027, +p[1], 0).getDate(); trk.appendChild(el('span', { class: 'dl', title: 'Tenggat ' + fmtDate(deadline), style: 'left:' + (((+p[1] - 1) + (+p[2] - 0.5) / dim) / 12 * 100) + '%' })); }
    }
    return el('div', { class: 'gr' }, [el('div', { class: 'gl' }, [el('b', { text: label }), sub ? el('small', { text: sub }) : null]), trk]);
  }
  function group(t) { gt.appendChild(el('div', { class: 'grp', text: t })); }
  var jt = el('div', { class: 'chips', style: 'margin-bottom:14px' }, ['Semua'].concat(divisiList()).map(function (x) {
    return el('button', { class: F.jdiv === x ? 'on' : '', text: x === 'Semua' ? 'Semua divisi' : x, onclick: function () { F.jdiv = x; render(); } }); }));
  app.appendChild(jt);
  var all = F.jdiv === 'Semua';
  if (all) group('Renstra 2027 · sasaran 1 tahun');
  if (all) D.renstra.forEach(function (r) { gt.appendChild(row(d(r, 'Sasaran'), v(r, 'Target disepakati') ? 'Disepakati: ' + d(r, 'Target disepakati') : 'Usulan: ' + d(r, 'Target 2027'), 1, 12, 'rs', d(r, 'Target disepakati') || d(r, 'Target 2027'))); });
  divisiList().filter(function (dv) { return all || dv === F.jdiv; }).forEach(function (dv) {
    group('Program 2027 · ' + dv);
    D.program.filter(function (r) { return d(r, 'Divisi') === dv; }).forEach(function (r) {
      var st = d(r, 'Status') || 'Belum mulai', pr = num(v(r, 'Progres (%)'));
      gt.appendChild(row(d(r, 'Program'), (d(r, 'Waktu') || '') + (v(r, 'Tenggat') ? ' · tenggat ' + fmtDate(v(r, 'Tenggat')) : ''), num(v(r, 'Bulan mulai')), num(v(r, 'Bulan selesai')), SCLS[st], st + ' · ' + pr + '%', pr, v(r, 'Tenggat')));
    });
  });
  if (all) group('Renja · sasaran jangka panjang di 2027');
  if (all) D.renja.forEach(function (r) {
    var st = d(r, 'Status'), off = st === 'Tertunda', done = st === 'Selesai';
    gt.appendChild(row(d(r, 'Kode') + ' · ' + d(r, 'Sasaran'), d(r, 'Catatan'), 1, 12, off ? 'off' : done ? 's-ok' : 'rj', off ? 'Ditunda di 2027' : done ? 'Selesai' : st || 'Belum mulai'));
  });
  card.appendChild(el('div', { class: 'gantt' }, [gt]));
  app.appendChild(card);
}

/* ---------- Program 2027 ---------- */
function vProgram(app) {
  if (!F.progInit) { F.progInit = 1; if (!isAdmin() && myDivisi().length && divisiList().indexOf(myDivisi()[0]) >= 0) F.div = myDivisi()[0]; }
  var fl = el('div', { class: 'filters' });
  fl.appendChild(el('div', { class: 'chips' }, ['Semua'].concat(divisiList()).map(function (x) { return el('button', { class: F.div === x ? 'on' : '', text: x, onclick: function () { F.div = x; render(); } }); })));
  var gs = el('select'); ['Semua goals'].concat(GOALS, [NONE]).forEach(function (x) { var o = el('option', { value: x, text: x === 'Semua goals' ? 'Filter: semua goals' : 'Goal: ' + x }); if (F.goal === x) o.selected = true; gs.appendChild(o); });
  gs.addEventListener('change', function () { F.goal = gs.value; render(); }); fl.appendChild(gs);
  app.appendChild(fl);
  var pend = pendingStatus();
  if (isAdmin() && pend.length) app.appendChild(el('div', { class: 'pendbar' }, [el('b', { text: '⏳ ' + pend.length + ' usulan status menunggu persetujuan Anda' }),
    el('button', { class: 'btn ' + (F.pend ? 'gold' : 'ghost'), text: F.pend ? 'Tampilkan semua program' : 'Lihat usulan', onclick: function () { F.pend = !F.pend; render(); } })]));
  if (!pend.length) F.pend = false;
  var wrap = el('div', { class: 'cards' });
  D.program.filter(function (r) { if (F.pend) return pend.indexOf(r) >= 0; return (F.div === 'Semua' || d(r, 'Divisi') === F.div) && (F.goal === 'Semua goals' || F.goal === 'Semua' || goalsOf(r).indexOf(F.goal) >= 0); }).forEach(function (r) {
    wrap.appendChild(lockIf(el('div', { class: 'card pc' }, [
      el('div', { class: 'head' }, [el('span', { class: 'tag', text: d(r, 'Divisi') + ' · ' + d(r, 'PIC') }), d(r, 'Prioritas') ? el('span', { class: 'badge ' + d(r, 'Prioritas'), text: d(r, 'Prioritas') }) : null]),
      el('div', { class: 'title', text: d(r, 'Program') }),
      goalEditor('program', r),
      el('div', { class: 'meta' }, [el('div', null, [el('small', { text: 'Target' }), d(r, 'Target') || '–']), el('div', null, [el('small', { text: 'Kebutuhan' }), d(r, 'Kebutuhan / Anggaran') || '–'])]),
      picSelect('program', r, 'PIC', 'PIC (jabatan)'),
      el('div', { class: 'sched' }, [
        el('div', null, [el('label', { text: 'WAKTU' }), (function () { var i = el('input', { type: 'text' }); i.value = v(r, 'Waktu') || ''; i.addEventListener('change', function () { setv(r, 'Waktu', i.value); save('program', r, 'Waktu', i.value); }); return i; })()]),
        monthSelect('program', r, 'Bulan mulai', 'Mulai'), monthSelect('program', r, 'Bulan selesai', 'Selesai'),
        el('div', null, [el('label', { text: 'TENGGAT' }), (function () { var i = el('input', { type: 'date' }); i.value = v(r, 'Tenggat') || ''; i.addEventListener('change', function () { setv(r, 'Tenggat', i.value, fmtDate(i.value)); save('program', r, 'Tenggat', i.value); }); return i; })()])
      ]),
      el('span', { class: 'fl', text: 'STATUS' }),
      statusEditor(r),
      progressInput('program', r, 'Progres (%)'),
      textInput('program', r, 'Catatan', 'Catatan', true),
      el('div', { class: 'keep' }, [remButton(r)])
    ]), canEdit('program', r), 'Hanya divisi ' + d(r, 'Divisi') + ' dan admin yang bisa mengisi program ini.'));
  });
  if (!wrap.children.length) wrap.appendChild(el('div', { class: 'muted', text: 'Tidak ada program untuk filter ini.' }));
  app.appendChild(wrap);
}

/* status program 2027: ke/dari "Tertunda" harus disetujui admin */
function statusEditor(r) {
  var box = el('div');
  function cur() { return d(r, 'Status') || 'Belum mulai'; }
  function draw() {
    box.innerHTML = '';
    var u = r['Usulan status'];
    box.appendChild(segment(STATUS, cur(), function (s) {
      if (s === cur()) return;
      if (!isAdmin() && (s === 'Tertunda' || cur() === 'Tertunda')) { askForm(s); return; }
      setv(r, 'Status', s); save('program', r, 'Status', s);
    }));
    if (!isAdmin()) box.appendChild(el('div', { class: 'muted', style: 'font-size:11.5px;margin-top:4px', text: 'Ubah ke atau dari "Tertunda" perlu persetujuan admin.' }));
    if (u && u.v) {
      var when = u.pada ? new Date(u.pada).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
      var pb = el('div', { class: 'pendbox keep' }, [
        el('b', { text: '⏳ Menunggu persetujuan admin: ' + (u.dari || cur()) + ' → ' + u.v }),
        el('div', { text: 'Alasan: ' + (u.alasan || '-') }),
        el('small', { class: 'muted', text: 'Diajukan oleh ' + (u.oleh || '-') + (when ? ' · ' + when : '') })]);
      if (isAdmin()) {
        var ok = el('button', { class: 'btn green', text: '✓ Setujui' }), no = el('button', { class: 'btn ghost danger', text: 'Tolak' });
        var go = function (yes) { ok.disabled = no.disabled = true; SB.rpc('ag_decide_status', { p_row: r._row, p_setuju: yes }).then(function (res) {
          if (res.error) { toast('Gagal: ' + errMsg(res.error), true); ok.disabled = no.disabled = false; return; }
          if (yes) setv(r, 'Status', u.v); delete r['Usulan status']; toast(yes ? 'Disetujui — status jadi ' + u.v + ' ✓' : 'Usulan ditolak'); render(); }); };
        ok.addEventListener('click', function () { go(true); }); no.addEventListener('click', function () { go(false); });
        pb.appendChild(el('div', { class: 'row-acts', style: 'margin-top:8px' }, [ok, no]));
      }
      box.appendChild(pb);
    }
  }
  function askForm(s) {
    draw();
    var ta = el('textarea', { placeholder: 'Alasan ' + (s === 'Tertunda' ? 'menunda program ini' : 'melanjutkan program ini') + '…' });
    var send = el('button', { class: 'btn gold', text: 'Ajukan ke admin' }), cancel = el('button', { class: 'btn ghost', text: 'Batal' });
    var f = el('div', { class: 'pendbox ask' }, [el('b', { text: 'Ajukan perubahan status: ' + cur() + ' → ' + s }), ta, el('div', { class: 'row-acts', style: 'margin-top:8px' }, [send, cancel])]);
    cancel.addEventListener('click', draw);
    send.addEventListener('click', function () {
      if (!ta.value.trim()) { toast('Tulis alasannya dulu', true); return; }
      send.disabled = true;
      SB.rpc('ag_request_status', { p_row: r._row, p_status: s, p_alasan: ta.value.trim() }).then(function (res) {
        if (res.error) { toast('Gagal: ' + errMsg(res.error), true); send.disabled = false; return; }
        r['Usulan status'] = res.data; toast('Usulan terkirim. Menunggu persetujuan admin ✓'); draw();
      });
    });
    box.appendChild(f); ta.focus();
  }
  draw();
  return box;
}

/* ---------- Program 2026 ---------- */
function carryButton(r) {
  var pick = d(r, 'Lanjut ke 2027?');
  if (pick !== 'Lanjut' && pick !== 'Lanjut dengan revisi') return null;
  if (inProgram2027(d(r, 'Program'))) return el('button', { class: 'btn', disabled: 'disabled', text: '✓ Sudah ada di Program 2027' });
  return el('button', { class: 'btn gold', text: '+ Tambahkan ke Program 2027', onclick: function (e) {
    e.target.disabled = true;
    add('program', { 'Divisi': d(r, 'Divisi'), 'PIC': picOf(d(r, 'Divisi')), 'Program': d(r, 'Program'), 'Waktu': d(r, 'Waktu'), 'Target': d(r, 'Target'),
      'Status': 'Belum mulai', 'Progres (%)': 0, 'Goals didukung': v(r, 'Goals didukung'), 'Catatan': 'Lanjutan program 2026' + (pick === 'Lanjut dengan revisi' ? ' (perlu revisi)' : '') }, 'Masuk ke Program 2027 ✓');
  } });
}
function vP26(app) {
  var L = D.p26, c = function (x) { return L.filter(function (r) { return d(r, 'Lanjut ke 2027?') === x; }).length; };
  var g = el('div', { class: 'g', style: 'margin-bottom:18px' });
  g.appendChild(tile('Lanjut', c('Lanjut'), 'program', '#2E7D57'));
  g.appendChild(tile('Lanjut dengan revisi', c('Lanjut dengan revisi'), 'program', '#2F5BB7'));
  g.appendChild(tile('Tidak dilanjutkan', c('Tidak'), 'program', '#C0504A'));
  g.appendChild(tile('Belum diputuskan', L.length - c('Lanjut') - c('Lanjut dengan revisi') - c('Tidak'), 'dari ' + L.length + ' program', '#B8924A'));
  app.appendChild(g);
  var divs = ['Semua']; L.forEach(function (r) { if (divs.indexOf(d(r, 'Divisi')) < 0) divs.push(d(r, 'Divisi')); });
  app.appendChild(el('div', { class: 'filters' }, [el('div', { class: 'chips' }, divs.map(function (x) { return el('button', { class: F.p26div === x ? 'on' : '', text: x, onclick: function () { F.p26div = x; render(); } }); }))]));
  var wrap = el('div', { class: 'cards' });
  L.filter(function (r) { return F.p26div === 'Semua' || d(r, 'Divisi') === F.p26div; }).forEach(function (r) {
    var st = d(r, 'Status 2026'), cls = /tidak|belum/i.test(st) ? 's-bad' : /sebagian|awal|di surabaya/i.test(st) ? 's-run' : 's-ok';
    wrap.appendChild(lockIf(el('div', { class: 'card pc' }, [
      el('div', { class: 'head' }, [el('span', { class: 'tag', text: d(r, 'Divisi') }), el('span', { class: 'pill ' + cls, text: st })]),
      el('div', { class: 'title', text: d(r, 'Program') }),
      goalEditor('p26', r),
      el('div', { class: 'meta' }, [el('div', null, [el('small', { text: 'Waktu 2026' }), d(r, 'Waktu')]), el('div', null, [el('small', { text: 'Target' }), d(r, 'Target')])]),
      el('span', { class: 'fl', text: 'LANJUT KE 2027?' }),
      segment(LANJUT, d(r, 'Lanjut ke 2027?'), function (s) { setv(r, 'Lanjut ke 2027?', s); save('p26', r, 'Lanjut ke 2027?', s, function () { if (TAB === 'p26') render(); }); }),
      canDiv(d(r, 'Divisi')) ? el('div', { class: 'keep' }, [carryButton(r)]) : carryButton(r),
      el('div', { style: 'margin-top:12px' }, [textInput('p26', r, 'Catatan', 'Catatan', true)])
    ]), canEdit('p26', r), 'Program 2026 sudah keputusan raker. Hanya admin yang bisa mengubah.'));
  });
  app.appendChild(wrap);
}

/* ---------- Renstra & Renja ---------- */
function addForm(title, key, fields, defaults, okMsg) {
  var box = el('div', { class: 'card formcard' }), open = false, inputs = {};
  var toggle = el('button', { class: 'btn ghost', text: '+ ' + title });
  var form = el('div', { style: 'display:none;margin-top:14px' }), grid = el('div', { class: 'two' });
  fields.forEach(function (f) {
    var inp;
    if (f[2] === 'select') { inp = el('select'); f[3].forEach(function (o) { inp.appendChild(el('option', { value: o, text: o || '— pilih —' })); }); }
    else if (f[2] === 'month') { inp = el('select'); inp.appendChild(el('option', { value: '', text: '—' })); BULAN.forEach(function (b, i) { inp.appendChild(el('option', { value: i + 1, text: b })); }); }
    else if (f[2] === 'goals') { inp = el('div', { class: 'gpick' }); inp._val = []; GOALS.concat([NONE]).forEach(function (gname) { var b = el('button', { type: 'button', class: gname === NONE ? 'none' : '', text: gname }); b.addEventListener('click', function () { var i = inp._val.indexOf(gname); if (gname === NONE) inp._val = i >= 0 ? [] : [NONE]; else { inp._val = inp._val.filter(function (x) { return x !== NONE; }); if (i >= 0) inp._val.splice(inp._val.indexOf(gname), 1); else inp._val.push(gname); } inp.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', inp._val.indexOf(x.textContent) >= 0); }); }); inp.appendChild(b); }); }
    else inp = el('input', { type: f[2] === 'date' ? 'date' : 'text', placeholder: f[3] || '' });
    inputs[f[0]] = inp;
    grid.appendChild(el('div', { style: f[2] === 'goals' || f[5] ? 'grid-column:1/-1' : '' }, [el('span', { class: 'fl', text: f[1].toUpperCase() }), inp]));
  });
  form.appendChild(grid);
  var submit = el('button', { class: 'btn gold', style: 'margin-top:14px', text: 'Simpan ke spreadsheet' });
  submit.addEventListener('click', function () {
    var data = Object.assign({}, defaults || {});
    for (var k in inputs) data[k] = inputs[k]._val ? inputs[k]._val.join(', ') : String(inputs[k].value).trim();
    if (data.Divisi && !data.PIC && key === 'program') data.PIC = picOf(data.Divisi);
    var need = fields.filter(function (f) { return f[4] && !data[f[0]]; });
    if (need.length) { toast('Lengkapi: ' + need.map(function (f) { return f[1]; }).join(', '), true); return; }
    submit.disabled = true; add(key, data, okMsg);
  });
  form.appendChild(submit);
  toggle.addEventListener('click', function () { open = !open; form.style.display = open ? 'block' : 'none'; });
  box.appendChild(toggle); box.appendChild(form);
  return box;
}
function vRenstra(app) {
  app.appendChild(el('div', { class: 'sec-title', style: 'margin-top:4px', text: 'Renstra 2027 · rencana 1 tahun' }));
  app.appendChild(el('p', { class: 'muted', style: 'margin:-4px 0 14px', text: 'Ketik angka yang disepakati rapat di kolom "Target disepakati", lalu tekan Simpan.' }));
  var g = el('div', { class: 'cards' });
  D.renstra.forEach(function (r) {
    g.appendChild(el('div', { class: 'card pc' }, [el('div', { class: 'title', style: 'margin-top:0', text: d(r, 'Sasaran') }),
      el('div', { class: 'meta' }, [el('div', null, [el('small', { text: 'Target usulan' }), d(r, 'Target 2027')]), el('div', null, [el('small', { text: 'Keterangan' }), d(r, 'Keterangan') || '–'])]),
      lockIf(el('div', null, [saveField('renstra', r, 'Target disepakati', 'Target disepakati', 'contoh: ' + (d(r, 'Target 2027') || 'Rp750 juta'))]), isAdmin(), 'Hanya admin yang bisa mengisi Renstra.')]));
  });
  app.appendChild(g);
  var forms = el('div', { class: 'g', style: 'margin-top:18px' });
  var f1 = addForm('Tambah sasaran Renstra', 'renstra', [
    ['Sasaran', 'Sasaran', 'text', 'contoh: Biaya operasional', true], ['Target 2027', 'Target usulan', 'text', 'contoh: Turun 10%', true], ['Keterangan', 'Keterangan', 'text', 'opsional', false, true]
  ], null, 'Sasaran ditambahkan ✓'); f1.classList.add('s5');
  var f2 = addForm('Tambah program kerja 2027', 'program', [
    ['Divisi', 'Divisi', 'select', [''].concat(divisiList().filter(canDiv)), true], ['Prioritas', 'Prioritas', 'select', ['', 'Tinggi', 'Sedang', 'Rendah']],
    ['Program', 'Nama program', 'text', 'contoh: Otomatisasi laporan harian cabang', true, true],
    ['Waktu', 'Waktu', 'text', 'contoh: Januari–Maret'], ['Tenggat', 'Tenggat', 'date'],
    ['Bulan mulai', 'Bulan mulai', 'month'], ['Bulan selesai', 'Bulan selesai', 'month'],
    ['Target', 'Target', 'text', 'contoh: Laporan selesai H+1'], ['Kebutuhan / Anggaran', 'Kebutuhan / anggaran', 'text', 'opsional'],
    ['Goals didukung', 'Mendukung goals 2027', 'goals']
  ], { 'Status': 'Belum mulai', 'Progres (%)': 0 }, 'Program ditambahkan ✓'); f2.classList.add('s7');
  if (isAdmin() || myDivisi().length) forms.appendChild(f2);
  if (isAdmin()) forms.appendChild(f1);
  app.appendChild(forms);

  app.appendChild(el('div', { class: 'sec-title', text: 'Renja 2026–2030 · rencana jangka panjang' }));
  var g2 = el('div', { class: 'cards' });
  D.renja.forEach(function (r) {
    g2.appendChild(el('div', { class: 'card pc' }, [
      el('div', { class: 'head' }, [el('span', { class: 'tag', text: 'Sasaran ' + d(r, 'Kode') }), el('span', { class: 'muted', text: 'Posisi akhir 2026: ' + d(r, 'Posisi akhir 2026') })]),
      el('div', { class: 'title', text: d(r, 'Sasaran') }), el('div', { class: 'muted', style: 'margin-bottom:10px', text: d(r, 'Catatan') }),
      lockIf(el('div', null, [segment(STATUS, d(r, 'Status'), function (s) { setv(r, 'Status', s); save('renja', r, 'Status', s); })]), isAdmin(), 'Hanya admin yang bisa mengubah status Renja.')
    ]));
  });
  app.appendChild(g2);
  var used = D.renja.map(function (r) { return d(r, 'Kode').charAt(0); });
  var next = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter(function (c) { return used.indexOf(c) < 0; })[0] || '';
  var f3 = addForm('Tambah sasaran / program Renja', 'renja', [
    ['Sasaran', 'Sasaran atau program jangka panjang', 'text', 'contoh: Margin profit 20% pada 2029', true, true],
    ['Posisi akhir 2026', 'Posisi saat ini', 'text', 'contoh: 15%'], ['Catatan', 'Catatan / tahun target', 'text', 'contoh: Target 2029']
  ], { 'Kode': next, 'Status': 'Belum mulai' }, 'Sasaran Renja ditambahkan ✓');
  f3.style.marginTop = '18px'; if (isAdmin()) app.appendChild(f3);
}

/* ---------- Goals ---------- */
var GOAL_TAB = 0, EFF_DIV = 'Design dan Sosial Media';
var JENIS = ['', 'Input/rekap data', 'Cek ulang/verifikasi', 'Menunggu orang lain', 'Koordinasi WA/telepon', 'Membuat laporan', 'Revisi', 'Pekerjaan lapangan', 'Lainnya'];
var FREK = ['', 'Harian', 'Mingguan', 'Bulanan', 'Tidak tentu'];
function areaInput(key, r, header, label, placeholder) { return el('div', { class: 'field' }, [textInput(key, r, header, label, true, null, placeholder)]); }
function selectInput(key, r, header, opts) {
  var s = el('select'); opts.forEach(function (o) { var op = el('option', { value: o, text: o || '—' }); if ((v(r, header) || '') === o) op.selected = true; s.appendChild(op); });
  s.addEventListener('change', function () { setv(r, header, s.value); save(key, r, header, s.value); }); return s;
}
function plainInput(key, r, header, type, placeholder) {
  var i = el('input', { type: type || 'text', placeholder: placeholder || '' }); i.value = v(r, header) === 0 && type === 'number' ? '' : (v(r, header) || '');
  i.addEventListener('change', function () { setv(r, header, type === 'number' ? Number(i.value) || 0 : i.value); save(key, r, header, i.value); if (type === 'number' && TAB === 'goals') effSummaryRefresh(); }); return i;
}
function vGoals(app) {
  var G = D.goals;
  var tabs = el('div', { class: 'subtabs' });
  G.forEach(function (r, i) {
    tabs.appendChild(el('button', { class: i === GOAL_TAB ? 'on' : '', onclick: function () { GOAL_TAB = i; render(); } }, [
      el('span', { class: 'n', text: String(i + 1) }), el('span', null, [el('b', { text: goalKey(d(r, 'Goals 2027')) || d(r, 'Goals 2027') }), el('small', { text: (d(r, 'Status') || 'Belum mulai') + ' · ' + num(v(r, 'Progres (%)')) + '%' })])]));
  });
  app.appendChild(tabs);
  var r = G[GOAL_TAB]; if (!r) return;
  var gk = goalKey(d(r, 'Goals 2027')), sup = D.program.filter(function (p) { return goalsOf(p).indexOf(gk) >= 0; });
  var g = el('div', { class: 'g' });
  g.appendChild(el('div', { class: 'card hero s12' }, [ring(num(v(r, 'Progres (%)')), 116, 11), el('div', { style: 'flex:1' }, [
    el('div', { class: 'big', text: 'Goal ' + (GOAL_TAB + 1) + ' · 2027' }),
    el('div', { style: 'font-family:Fraunces,Georgia,serif;font-size:27px;font-weight:600;margin-top:6px', text: d(r, 'Goals 2027') }),
    el('div', { class: 'line', text: [d(r, 'Status') || 'Belum mulai', v(r, 'PIC') ? 'PIC ' + d(r, 'PIC') : 'PIC belum diisi', v(r, 'Tenggat') ? 'tenggat ' + fmtDate(v(r, 'Tenggat')) : 'tenggat belum diisi', sup.length + ' program pendukung'].join(' · ') })
  ])]));
  // detail
  var gok = canEdit('goals', r), gmsg = 'Hanya PIC goal ini (' + (d(r, 'PIC') || 'belum ditentukan') + ') dan admin yang bisa mengisi.';
  g.appendChild(lockIf(el('div', { class: 'card s8' }, [el('h3', { text: 'Detail dan rencana' }), el('p', { class: 'hint', text: 'Tersimpan otomatis setelah Anda selesai mengetik dan pindah kolom.' }),
    areaInput('goals', r, 'Detail', 'Detail / latar belakang', 'Apa yang ingin dicapai dan kenapa penting'),
    areaInput('goals', r, 'Teknis pelaksanaan', 'Teknis pelaksanaan', 'Cara menjalankan, tahapan besar, siapa terlibat'),
    areaInput('goals', r, 'Indikator keberhasilan', 'Indikator keberhasilan', 'Ukuran berhasil, misalnya angka atau dokumen yang terbit'),
    el('div', { class: 'two' }, [areaInput('goals', r, 'Risiko / kendala', 'Risiko / kendala', 'Apa yang bisa menghambat'), areaInput('goals', r, 'Dukungan dibutuhkan', 'Dukungan dibutuhkan', 'Dari divisi lain atau manajemen')]),
    areaInput('goals', r, 'Catatan', 'Catatan pembahasan', 'Hasil diskusi, keputusan rapat')]), gok, gmsg));
  // waktu
  g.appendChild(lockIf(el('div', { class: 'card s4' }, [el('h3', { text: 'Waktu dan penanggung jawab' }), el('p', { class: 'hint', text: 'Jadwal, PIC, anggaran, dan status goal.' }),
    picSelect('goals', r, 'PIC', 'PIC (jabatan)'),
    el('div', { class: 'two' }, [el('div', { class: 'field' }, [textInput('goals', r, 'Waktu mulai', 'Mulai', false, 'date')]), el('div', { class: 'field' }, [textInput('goals', r, 'Waktu selesai', 'Selesai', false, 'date')])]),
    el('div', { class: 'field' }, [textInput('goals', r, 'Tenggat', 'Tenggat', false, 'date')]),
    el('div', { class: 'field' }, [textInput('goals', r, 'Anggaran', 'Anggaran', false, 'text', 'contoh: Rp5.000.000')]),
    el('span', { class: 'fl', text: 'STATUS' }), segment(STATUS, d(r, 'Status') || 'Belum mulai', function (s) { setv(r, 'Status', s); save('goals', r, 'Status', s); }),
    progressInput('goals', r, 'Progres (%)')]), gok, gmsg));
  // langkah kerja
  var steps = D.steps.filter(function (x) { return d(x, 'Goal') === gk; });
  var sc = el('div', { class: 'card s7' }, [el('h3', { text: 'Langkah kerja' }), el('p', { class: 'hint', text: steps.length ? steps.filter(function (x) { return d(x, 'Status') === 'Selesai'; }).length + ' dari ' + steps.length + ' langkah selesai.' : 'Pecah goal menjadi langkah-langkah kecil dengan PIC dan tenggat.' })]);
  steps.forEach(function (x) {
    sc.appendChild(lockIf(el('div', { class: 'step' }, [
      el('div', null, [el('b', { style: 'font-size:13.5px;color:var(--ink)', text: d(x, 'Langkah') }), el('div', { class: 'muted', style: 'font-size:12px;margin:2px 0 4px', text: v(x, 'Tenggat') ? 'tenggat ' + fmtDate(v(x, 'Tenggat')) : '' }), picSelect('steps', x, 'PIC')]),
      plainInput('steps', x, 'Tenggat', 'date'),
      segment([['Belum mulai', 's-wait'], ['Berjalan', 's-run'], ['Selesai', 's-ok']], d(x, 'Status') || 'Belum mulai', function (s) { setv(x, 'Status', s); save('steps', x, 'Status', s); })
    ]), canEdit('steps', x), 'Hanya PIC langkah, PIC goal, atau admin.'));
  });
  var nl = el('input', { type: 'text', placeholder: 'Langkah baru, contoh: Konsultasi notaris untuk akta PT' }), np = (function () { var s = el('select'); picOptions('').forEach(function (o) { s.appendChild(el('option', { value: o[0], text: o[1] })); }); return s; })(), nt = el('input', { type: 'date' });
  var addb = el('button', { class: 'btn gold', text: '+ Tambah langkah', onclick: function () { if (!nl.value.trim()) { toast('Isi nama langkah dulu', true); return; } addb.disabled = true; add('steps', { 'Goal': gk, 'Langkah': nl.value.trim(), 'PIC': np.value.trim(), 'Tenggat': nt.value, 'Status': 'Belum mulai' }, 'Langkah ditambahkan ✓'); } });
  if (gok) { sc.appendChild(el('div', { style: 'display:grid;grid-template-columns:2fr 1fr 1fr;gap:8px;margin-top:14px', class: 'addstep' }, [nl, np, nt])); sc.appendChild(el('div', { style: 'margin-top:10px' }, [addb])); }
  else sc.appendChild(el('div', { class: 'lockinfo', text: '🔒 Langkah baru hanya bisa ditambah PIC goal ini dan admin.' }));
  g.appendChild(sc);
  // program pendukung
  var pc = el('div', { class: 'card s5' }, [el('h3', { text: 'Program pendukung' }), el('p', { class: 'hint', text: sup.length ? 'Program 2027 berlabel "' + gk + '".' : 'Belum ada program 2027 yang mendukung goal ini. Tambahkan lewat tab Renstra & Renja atau beri label di tab Program 2027.' })]);
  var list = el('div', { class: 'list' });
  sup.forEach(function (p) { list.appendChild(el('div', { class: 'it' }, [el('div', null, [el('b', { text: d(p, 'Program') }), el('small', { text: d(p, 'Divisi') + ' · ' + num(v(p, 'Progres (%)')) + '%' })]), el('span', { class: 'pill ' + SCLS[d(p, 'Status') || 'Belum mulai'], text: d(p, 'Status') || 'Belum mulai' })])); });
  pc.appendChild(list); g.appendChild(pc);
  app.appendChild(g);
  if (gk === 'Efisiensi kerja') vEfisiensi(app);
  if (gk === 'KPI divisi ≥80%') vKpiDivisi(app);
}


/* ---------- Capaian KPI per divisi ---------- */
function divScore(dv) {
  if (dv === 'Marketing') { var k = kpiScore(); return { score: k.filled ? k.score : null, filled: k.filled, total: k.total, src: 'KPI Office Marketing (tertimbang)' }; }
  var rows = D.kpiDiv.filter(function (x) { return d(x, 'Divisi') === dv; });
  var f = rows.filter(function (x) { var c = v(x, 'Capaian (%)'); return c !== '' && c !== null; });
  var avg = f.length ? f.reduce(function (s, x) { return s + num(v(x, 'Capaian (%)')) * 100; }, 0) / f.length : null;
  return { score: avg, filled: f.length, total: rows.length, src: 'rata-rata ' + rows.length + ' KPI' };
}
function vKpiDivisi(app) {
  var divs = ['Design dan Sosial Media', 'HRD', 'Marketing', 'Operasional', 'RnD', 'HSE / K3', 'Finance'];
  app.appendChild(el('div', { class: 'sec-title', text: 'Capaian KPI per divisi · target minimal 80%' }));
  app.appendChild(el('p', { class: 'muted', style: 'margin:-4px 0 14px', text: 'Isi capaian (%) setiap KPI. Skor divisi = rata-rata capaian KPI-nya; Marketing memakai skor tertimbang dari tab KPI Marketing.' }));
  var sum = el('div', { class: 'card', style: 'margin-bottom:16px' });
  function drawSum() {
    sum.innerHTML = '';
    var ok = divs.filter(function (x) { var s = divScore(x).score; return s !== null && s >= 80; }).length;
    sum.appendChild(el('h3', { text: ok + ' dari ' + divs.length + ' divisi mencapai 80%' }));
    sum.appendChild(el('p', { class: 'hint', text: 'Garis emas menandai batas 80%.' }));
    divs.forEach(function (x) {
      var s = divScore(x), sc = s.score === null ? 0 : Math.min(100, s.score);
      var row = barRow(x, s.score === null ? 'belum diisi' : s.score.toFixed(0) + '% · ' + (s.score >= 80 ? 'tercapai' : 'di bawah 80%') + ' · ' + s.filled + '/' + s.total + ' KPI terisi', sc);
      var tr = row.querySelector('.track'); tr.style.position = 'relative';
      tr.appendChild(el('span', { style: 'position:absolute;left:80%;top:-3px;bottom:-3px;width:2px;background:#B8924A' }));
      if (s.score !== null) tr.firstChild.style.background = s.score >= 80 ? 'linear-gradient(90deg,#2E7D57,#4FA37A)' : 'linear-gradient(90deg,#C0504A,#D3706A)';
      sum.appendChild(row);
    });
  }
  drawSum(); app.appendChild(sum);
  var wrap = el('div', { class: 'cards' });
  divs.filter(function (x) { return x !== 'Marketing'; }).forEach(function (dv) {
    var rows = D.kpiDiv.filter(function (x) { return d(x, 'Divisi') === dv; }); if (!rows.length) return;
    var badge = el('span', { class: 'pill s-wait' });
    function upb() { var s = divScore(dv); badge.className = 'pill ' + (s.score === null ? 's-wait' : s.score >= 80 ? 's-ok' : 's-bad'); badge.textContent = s.score === null ? 'Belum diisi' : s.score.toFixed(0) + '%'; }
    upb();
    var c = el('div', { class: 'card pc' }, [el('div', { class: 'head' }, [el('span', { class: 'tag', text: dv }), badge])]);
    rows.forEach(function (x) {
      var cap = v(x, 'Capaian (%)'), inp = el('input', { type: 'number', min: 0, max: 200, style: 'width:96px;text-align:right', placeholder: '%', value: cap === '' || cap === null ? '' : Math.round(num(cap) * 1000) / 10 });
      inp.addEventListener('change', function () { var y = inp.value === '' ? '' : Number(inp.value); setv(x, 'Capaian (%)', y === '' ? '' : y / 100); upb(); drawSum(); save('kpiDiv', x, 'Capaian (%)', y); });
      c.appendChild(el('div', { class: 'qa' }, [
        el('div', { class: 'row', style: 'display:flex;justify-content:space-between;gap:10px;align-items:flex-start' }, [
          el('div', null, [el('div', { class: 'q', style: 'margin:0', text: d(x, 'KPI') }), el('div', { class: 'muted', style: 'font-size:12px', text: '2026: ' + (d(x, 'Realisasi 2026') || '–') + ' · target: ' + (d(x, 'Target 2027') || '–') + ' · ' + (d(x, 'Frekuensi') || '') })]),
          el('div', null, [el('span', { class: 'fl', text: 'CAPAIAN' }), inp])]),
        v(x, 'Catatan') ? el('div', { class: 'red', style: 'font-size:12px;margin-top:6px', text: d(x, 'Catatan') }) : null
      ]));
    });
    wrap.appendChild(lockIf(c, canDiv(dv), 'Hanya divisi ' + dv + ' dan admin yang bisa mengisi.'));
  });
  var mk = divScore('Marketing');
  wrap.appendChild(el('div', { class: 'card pc' }, [el('div', { class: 'head' }, [el('span', { class: 'tag', text: 'Marketing' }), el('span', { class: 'pill ' + (mk.score === null ? 's-wait' : mk.score >= 80 ? 's-ok' : 's-bad'), text: mk.score === null ? 'Belum diisi' : mk.score.toFixed(0) + '%' })]),
    el('div', { class: 'title', text: 'KPI Prioritas Digital Marketing' }), el('p', { class: 'muted', text: 'Skor tertimbang KPI divisi Marketing. Isi capaiannya di menu KPI Office.' }),
    el('button', { class: 'btn ghost', text: 'Buka KPI Office →', onclick: function () { TAB = 'kpi'; render(); window.scrollTo(0, 0); } })]));
  app.appendChild(wrap);
}

/* ---------- Kuesioner efisiensi per divisi ---------- */
function effStats(dv) {
  var jobs = D.effJob.filter(function (x) { return d(x, 'Divisi') === dv; });
  var all = D.effAns.filter(function (x) { return d(x, 'Divisi') === dv; });
  var ident = all.filter(function (x) { return /^A/.test(d(x, 'Bagian')); });
  var ans = all.filter(function (x) { return !/^A/.test(d(x, 'Bagian')); });
  var bl = D.effBlock.filter(function (x) { return d(x, 'Divisi') === dv; });
  var filled = Math.min(5, jobs.filter(function (x) { return v(x, 'Pekerjaan'); }).length) + ans.filter(function (x) { return v(x, 'Jawaban'); }).length;
  var total = 5 + ans.length;
  var hours = jobs.reduce(function (s, x) { return s + num(v(x, 'Jam per minggu')); }, 0);
  return { jobs: jobs, ans: ans, ident: ident, bl: bl, pct: total ? Math.round(filled / total * 100) : 0, hours: hours };
}
function identLine(id) {
  var m = {}; id.forEach(function (x) { m[d(x, 'Pertanyaan')] = v(x, 'Jawaban'); });
  if (!m['Nama pengisi']) return '';
  return 'Diisi oleh ' + m['Nama pengisi'] + (m['Jabatan'] ? ' (' + m['Jabatan'] + ')' : '') + (m['Tanggal pengisian'] ? ', ' + m['Tanggal pengisian'] : '') + (m['Jumlah orang di divisi'] ? ' · ' + m['Jumlah orang di divisi'] + ' orang di divisi' : '') + '. ';
}
function effSummary(app, st) {
  var ansMap = {}; st.ans.forEach(function (x) { ansMap[d(x, 'Pertanyaan')] = v(x, 'Jawaban'); });
  var jobs = st.jobs.filter(function (x) { return v(x, 'Pekerjaan'); });
  var c = el('div', { class: 'card', style: 'margin-bottom:16px' }, [el('h3', { text: 'Rangkuman masalah · ' + EFF_DIV }), el('p', { class: 'hint', text: identLine(st.ident) || 'Belum ada nama pengisi.' })]);
  if (!jobs.length && !st.ans.some(function (x) { return v(x, 'Jawaban'); })) {
    c.appendChild(el('p', { class: 'muted', text: 'Kuesioner divisi ini belum diisi. Isi di bagian bawah, rangkuman akan muncul otomatis setelah dimuat ulang.' })); app.appendChild(c); return;
  }
  function q(s) { for (var k in ansMap) if (k.indexOf(s) === 0) return ansMap[k]; return ''; }
  var tiles = [['Pekerjaan dicatat', String(jobs.length), 'yang menyita waktu'], ['Jam per minggu', st.hours ? st.hours.toLocaleString('id-ID') : '–', 'total dari tabel pekerjaan'],
    ['Input/rekap manual', short(q('Berapa jam per hari habis untuk input')), 'per hari'], ['Koordinasi WA/telepon', short(q('Berapa jam per hari habis untuk koordinasi')), 'per hari']];
  function short(s) { s = String(s || '').split(/[:(,\n]|\.\s/)[0].trim(); return s ? (s.length > 14 ? s.slice(0, 14) + '…' : s) : '–'; }
  c.appendChild(el('div', { class: 'rsum' }, tiles.map(function (t) { return el('div', { class: 'tile' }, [el('div', { class: 'lab', text: t[0] }), el('div', { class: 'val', text: t[1] }), el('div', { class: 'sub', text: t[2] })]); })));
  var g = el('div', { class: 'g' });
  var top = jobs.slice().sort(function (a, b) { return num(v(b, 'Jam per minggu')) - num(v(a, 'Jam per minggu')); }).slice(0, 5);
  var lc = el('div', { class: 'card s8', style: 'box-shadow:none' }, [el('h3', { text: 'Pekerjaan paling menyita waktu' })]);
  top.forEach(function (x, i) {
    lc.appendChild(el('div', { class: 'prob' }, [el('div', { class: 'no', text: String(i + 1) }),
      el('div', null, [el('div', { class: 't', text: d(x, 'Pekerjaan') }), d(x, 'Kenapa lama') ? el('div', { class: 'why', text: 'Kenapa lama: ' + d(x, 'Kenapa lama') }) : null,
        d(x, 'Usulan') ? el('div', { class: 'fix' }, [el('b', { text: 'Usulan: ' }), document.createTextNode(d(x, 'Usulan'))]) : null, d(x, 'Tindak lanjut') ? el('div', { class: 'fix' }, [el('b', { text: 'Tindak lanjut: ' }), document.createTextNode(d(x, 'Tindak lanjut'))]) : null]),
      el('div', { class: 'hrs' }, [document.createTextNode(num(v(x, 'Jam per minggu')) ? num(v(x, 'Jam per minggu')).toLocaleString('id-ID') : '–'), el('small', { text: 'jam/minggu' })])]));
  });
  if (jobs.length > 5) lc.appendChild(el('p', { class: 'hint', style: 'margin-top:8px', text: '+' + (jobs.length - 5) + ' pekerjaan lain, lihat tabel di bagian isian.' }));
  g.appendChild(lc);
  var right = el('div', { class: 's4', style: 'display:flex;flex-direction:column;gap:16px' });
  var pr = el('div', { class: 'card prio' }, [el('h3', { text: 'Prioritas perbaikan' })]);
  [['Satu hal yang diperbaiki', 'Jika hanya satu hal'], ['Jam yang bisa dihemat', 'Berapa jam per minggu yang bisa dihemat'], ['Yang dibutuhkan', 'Apa yang dibutuhkan'], ['Waktu hemat dipakai untuk', 'Pekerjaan apa yang akan Anda kerjakan']].forEach(function (p) {
    pr.appendChild(el('div', { class: 'k', text: p[0] })); pr.appendChild(el('div', { class: 'x', text: q(p[1]) || '–' })); });
  right.appendChild(pr);
  var bl = st.bl.filter(function (x) { return v(x, 'Divisi atau cabang terkait') || v(x, 'Yang dibutuhkan'); });
  var hc = el('div', { class: 'card', style: 'box-shadow:none' }, [el('h3', { text: 'Hambatan dengan divisi lain' })]);
  if (bl.length) { var ul = el('ul', { class: 'blist' }); bl.forEach(function (x) { ul.appendChild(el('li', null, [el('b', { text: d(x, 'Divisi atau cabang terkait') + ': ' }), document.createTextNode(d(x, 'Yang dibutuhkan') + (d(x, 'Masalah') ? ' · Masalah: ' + d(x, 'Masalah') : '') + (d(x, 'Usulan aturan') ? ' · Usulan: ' + d(x, 'Usulan aturan') : ''))])); }); hc.appendChild(ul); }
  else hc.appendChild(el('p', { class: 'muted', text: 'Tidak ada hambatan yang dicatat.' }));
  right.appendChild(hc); g.appendChild(right); c.appendChild(g);
  var other = [['Data ditulis lebih dari sekali', 'Data apa yang Anda tulis'], ['Sering tertunda', 'Pekerjaan apa yang paling sering tertunda'], ['Sering direvisi', 'Pekerjaan apa yang sering direvisi'], ['Bisa dihapus / diotomatiskan', 'Pekerjaan apa yang bisa dihapus'], ['Alat yang paling menghemat', 'Alat, fitur ERP']].filter(function (p) { return q(p[1]); });
  if (other.length) { var oc = el('div', { class: 'two', style: 'margin-top:16px' });
    other.forEach(function (p) { oc.appendChild(el('div', { class: 'tile', style: 'padding:12px 14px;border:1px solid var(--line);border-radius:12px' }, [el('div', { class: 'lab', text: p[0] }), el('div', { style: 'font-size:13.5px;margin-top:4px;white-space:pre-line', text: q(p[1]) })])); });
    c.appendChild(oc); }
  app.appendChild(c);
  app.appendChild(el('div', { class: 'edit-head' }, [el('div', { class: 'sec-title', text: 'Isian dan edit · ' + EFF_DIV })]));
}
var effSummaryRefresh = function () {};
function vEfisiensi(app) {
  var divs = []; D.effJob.forEach(function (x) { if (divs.indexOf(d(x, 'Divisi')) < 0) divs.push(d(x, 'Divisi')); });
  app.appendChild(el('div', { class: 'sec-title', text: 'Kuesioner efisiensi kerja per divisi' }));
  app.appendChild(el('p', { class: 'muted', style: 'margin:-4px 0 14px', text: 'Pilih divisi, lalu isi dan bahas bersama. Semua jawaban tersimpan ke spreadsheet (sheet Efisiensi Pekerjaan, Efisiensi Hambatan, dan Efisiensi Jawaban).' }));
  // ringkasan jam
  var sumCard = el('div', { class: 'card', style: 'margin-bottom:16px' });
  effSummaryRefresh = function () {
    sumCard.innerHTML = '';
    sumCard.appendChild(el('h3', { text: 'Jam kerja per minggu yang tersita pekerjaan lama' }));
    sumCard.appendChild(el('p', { class: 'hint', text: 'Total jam per minggu dari tabel pekerjaan setiap divisi. Semakin panjang, semakin besar peluang efisiensi.' }));
    var max = Math.max.apply(null, divs.map(function (x) { return effStats(x).hours; }).concat([1]));
    divs.forEach(function (x) { var st = effStats(x); sumCard.appendChild(barRow(x, (st.hours ? st.hours.toLocaleString('id-ID') + ' jam/minggu' : 'belum diisi') + ' · kuesioner ' + st.pct + '%', st.hours / max * 100, true)); });
  };
  effSummaryRefresh(); app.appendChild(sumCard);
  var pick = el('div', { class: 'divpick' });
  divs.forEach(function (x) { var st = effStats(x);
    pick.appendChild(el('button', { class: x === EFF_DIV ? 'on' : '', onclick: function () { EFF_DIV = x; render(); } }, [el('b', { text: x }), el('div', { class: 'track' + (st.pct >= 100 ? '' : ' gold') }, [el('i', { style: 'width:' + st.pct + '%' })]), el('small', { class: 'muted', text: 'Terisi ' + st.pct + '%' })])); });
  app.appendChild(pick);
  if (!F.effInit) { F.effInit = 1; if (!isAdmin()) { var mine = divs.filter(function (x) { return myDivisi().indexOf(x) >= 0; })[0]; if (mine) EFF_DIV = mine; } }
  var st = effStats(EFF_DIV), effOk = canDiv(EFF_DIV), effMsg = 'Hanya divisi ' + EFF_DIV + ' dan admin yang bisa mengisi kuesioner ini.';
  effSummary(app, st);
  // A. pekerjaan
  var ca = el('div', { class: 'card', style: 'margin-bottom:16px' }, [el('h3', { text: 'A. Pekerjaan yang paling menyita waktu · ' + EFF_DIV + ' (' + st.jobs.filter(function (x) { return v(x, 'Pekerjaan'); }).length + ')' }), el('p', { class: 'hint', text: identLine(st.ident) + 'Urut dari yang paling lama. Jam per minggu = frekuensi × waktu sekali kerja.' })]);
  var tbl = el('table', { class: 'jobt' }); var thead = el('thead', null, [el('tr', null, ['Pekerjaan', 'Jenis', 'Frekuensi', 'Waktu sekali', 'Jam/minggu', 'Kenapa lama', 'Usulan', 'Tindak lanjut'].map(function (t) { return el('th', { text: t }); }))]); tbl.appendChild(thead);
  var tb = el('tbody');
  st.jobs.forEach(function (x) {
    tb.appendChild(el('tr', null, [el('td', { style: 'min-width:200px' }, [plainInput('effJob', x, 'Pekerjaan', 'text', 'Nama pekerjaan')]), el('td', null, [selectInput('effJob', x, 'Jenis', JENIS)]), el('td', null, [selectInput('effJob', x, 'Frekuensi', FREK)]),
      el('td', null, [plainInput('effJob', x, 'Waktu sekali kerja', 'text', 'mis. 2 jam')]), el('td', { style: 'width:90px' }, [plainInput('effJob', x, 'Jam per minggu', 'number', '0')]),
      el('td', null, [plainInput('effJob', x, 'Kenapa lama', 'text')]), el('td', null, [plainInput('effJob', x, 'Usulan', 'text')]), el('td', null, [plainInput('effJob', x, 'Tindak lanjut', 'text', 'Hasil pembahasan')])]));
  });
  tbl.appendChild(tb); ca.appendChild(el('div', { style: 'overflow-x:auto' }, [tbl])); app.appendChild(lockIf(ca, effOk, effMsg));
  // B, D, E, F
  var sections = {}; st.ans.forEach(function (x) { var b = d(x, 'Bagian'); (sections[b] = sections[b] || []).push(x); });
  var g = el('div', { class: 'g' });
  var SPAN = { B: 's7', D: 's5', E: 's6', F: 's6' };
  function qCard(b) { var c = el('div', { class: 'card ' + (SPAN[b.charAt(0)] || 's6') }, [el('h3', { text: b })]);
    sections[b].forEach(function (x) { c.appendChild(el('div', { class: 'qa' }, [el('div', { class: 'q', text: d(x, 'Pertanyaan') }), textInput('effAns', x, 'Jawaban', '', true, null, 'Jawaban…')])); });
    g.appendChild(lockIf(c, effOk, effMsg)); }
  var keys = Object.keys(sections).sort();
  keys.filter(function (b) { return /^[BD]/.test(b); }).forEach(qCard);
  // C. hambatan
  var cc = el('div', { class: 'card s12' }, [el('h3', { text: 'C. Hambatan dengan divisi lain' }), el('p', { class: 'hint', text: 'Apa yang dibutuhkan dari divisi atau cabang lain, masalah yang sering terjadi, dan usulan aturannya.' })]);
  var t2 = el('table', { class: 'jobt' }); t2.appendChild(el('thead', null, [el('tr', null, ['Divisi / cabang terkait', 'Yang dibutuhkan', 'Masalah', 'Usulan aturan'].map(function (t) { return el('th', { text: t }); }))]));
  var tb2 = el('tbody'); st.bl.forEach(function (x) { tb2.appendChild(el('tr', null, ['Divisi atau cabang terkait', 'Yang dibutuhkan', 'Masalah', 'Usulan aturan'].map(function (hh) { return el('td', null, [plainInput('effBlock', x, hh, 'text')]); }))); });
  t2.appendChild(tb2); cc.appendChild(t2); g.appendChild(lockIf(cc, effOk, effMsg));
  keys.filter(function (b) { return /^[EF]/.test(b); }).forEach(qCard);
  app.appendChild(g);
}
function goalKey(full) {
  var f = String(full).toLowerCase();
  if (f.indexOf('brand') >= 0) return 'Identitas Branding'; if (f.indexOf('legal') >= 0) return 'Legalitas PT'; if (f.indexOf('profit') >= 0) return 'Profit +5%';
  if (f.indexOf('libur') >= 0) return 'Libur CS'; if (f.indexOf('gaji') >= 0) return 'Kenaikan gaji'; if (f.indexOf('efisien') >= 0) return 'Efisiensi kerja'; if (f.indexOf('kpi') >= 0) return 'KPI divisi ≥80%'; return '';
}

/* ---------- KPI ---------- */
/* ---------- KPI Office: KPI per jabatan ---------- */
function kpiDivisiOf(r) { return d(r, 'Divisi') || 'Marketing'; }
function kpiScore(rows) {
  rows = rows || D.kpi.filter(function (r) { return kpiDivisiOf(r) === 'Marketing'; });
  var s = 0, filled = 0, bobot = 0;
  rows.forEach(function (r) { var b = num(v(r, 'Bobot')); bobot += b; var c = v(r, 'Capaian (%)'); if (c !== '' && c !== null) { filled++; s += b * num(c) * 100; } });
  return { score: s, filled: filled, total: rows.length, bobot: Math.round(bobot * 1000) / 10 };
}
function kpiGroups() {
  var map = {}, order = [];
  D.kpi.forEach(function (r) { var j = (v(r, 'Jabatan') || '').trim() || '(belum ada jabatan)'; if (!map[j]) { map[j] = []; order.push(j); } map[j].push(r); });
  return order.map(function (j) {
    var m = PIC_LIST.filter(function (x) { return (x.jabatan || '').toLowerCase() === j.toLowerCase(); })[0];
    return { jab: j, nama: m ? m.nama : '', rows: map[j], sk: kpiScore(map[j]) };
  });
}
function scoreCls(sk) { return !sk.filled ? 's-wait' : sk.score >= 80 ? 's-ok' : 's-bad'; }
var KPI_JAB = 'Semua';
function kpiDivSummary(groups) {
  // persentase capaian per divisi = rata-rata skor jabatan di divisi itu (yang sudah diisi)
  var map = {}, order = [];
  groups.forEach(function (g) { var m = PIC_LIST.filter(function (x) { return (x.jabatan || '').toLowerCase() === g.jab.toLowerCase(); })[0]; var dv = (m && m.divisi && m.divisi[0]) || kpiDivisiOf(g.rows[0]) || '-'; if (!map[dv]) { map[dv] = []; order.push(dv); } map[dv].push(g); });
  return order.map(function (dv) {
    var f = map[dv].filter(function (g) { return g.sk.filled; });
    return { dv: dv, jabs: map[dv], score: f.length ? f.reduce(function (a, g) { return a + g.sk.score; }, 0) / f.length : null };
  });
}
function vKpi(app) {
  var groups = kpiGroups(), admin = isAdmin();
  var mine = groups.filter(function (g) { return picMatch(g.jab); });

  // 1) capaian semua divisi & jabatan — bisa dilihat semua orang
  app.appendChild(el('div', { class: 'sec-title', style: 'margin-top:0', text: 'Capaian KPI per divisi' }));
  var sum = el('div', { class: 'g kpisum' });
  function drawSum() {
    sum.innerHTML = '';
    groups.forEach(function (g) { g.sk = kpiScore(g.rows); });
    if (!groups.length) { sum.appendChild(el('div', { class: 'card s12 muted', text: 'Belum ada KPI yang dibuat.' })); return; }
    kpiDivSummary(groups).forEach(function (x) {
      var sc = x.score;
      var c = el('div', { class: 'card s4 kpidiv' }, [
        el('div', { class: 'kpidh' }, [ring(Math.min(100, sc || 0), 84, 9, sc !== null && sc >= 80 ? '#2E7D57' : '#B8924A', '#EEEFF4'),
          el('div', null, [el('span', { class: 'tag', text: 'Divisi' }), el('div', { class: 'title', text: x.dv }),
            el('span', { class: 'pill ' + (sc === null ? 's-wait' : sc >= 80 ? 's-ok' : 's-bad'), text: sc === null ? 'Belum diisi' : 'Capaian ' + sc.toFixed(1) + '%' })])])]);
      x.jabs.forEach(function (g) {
        var me = picMatch(g.jab);
        var row = barRow(g.jab + (g.nama ? ' — ' + g.nama : '') + (me ? ' (Anda)' : ''), g.sk.filled ? g.sk.score.toFixed(1) + '% · ' + g.sk.filled + '/' + g.sk.total : 'Belum diisi', Math.min(100, g.sk.score), g.sk.score < 80);
        if (me) row.classList.add('me');
        if (admin) { row.style.cursor = 'pointer'; row.addEventListener('click', function () { KPI_JAB = g.jab; render(); }); }
        c.appendChild(row);
      });
      sum.appendChild(c);
    });
  }
  drawSum();
  app.appendChild(sum);

  // 2) kolom isian: hanya KPI jabatan yang login (admin: semua, bisa difilter)
  var shown = admin ? groups : mine;
  if (admin) {
    if (groups.every(function (g) { return g.jab !== KPI_JAB; })) KPI_JAB = 'Semua';
    if (groups.length > 1) app.appendChild(el('div', { class: 'chips', style: 'margin:18px 0 0' }, ['Semua'].concat(groups.map(function (g) { return g.jab; })).map(function (j) {
      return el('button', { class: KPI_JAB === j ? 'on' : '', text: j === 'Semua' ? 'Semua jabatan' : j, onclick: function () { KPI_JAB = j; render(); } }); })));
    shown = groups.filter(function (g) { return KPI_JAB === 'Semua' || g.jab === KPI_JAB; });
  }
  if (!shown.length && !admin) {
    app.appendChild(el('div', { class: 'card', style: 'margin-top:18px' }, [el('h3', { text: 'Isi KPI saya' }),
      el('p', { class: 'muted', text: 'Belum ada KPI untuk jabatan Anda (' + (ME.jabatan || 'jabatan belum diisi') + '). Minta admin menambahkan KPI untuk jabatan ini' + (ME.jabatan ? '' : ' dan mengisi jabatan Anda di menu Anggota') + '.' })]));
  }
  shown.forEach(function (g) {
    var head = el('div', { class: 'sec-title' });
    function updHead(again) { if (again) drawSum(); var sk = kpiScore(g.rows); head.textContent = (admin && !picMatch(g.jab) ? 'KPI ' : 'Isi KPI saya — ') + g.jab + (g.nama ? ' (' + g.nama + ')' : '') + ' · skor ' + sk.score.toFixed(1) + '%'; }
    updHead(); app.appendChild(head);
    var wrap = el('div', { class: 'cards' });
    g.rows.forEach(function (r) { wrap.appendChild(kpiCard(r, function () { updHead(true); })); });
    app.appendChild(wrap);
  });
  if (admin) app.appendChild(kpiAddForm());
}
function kpiCard(r, onChange) {
  var admin = isAdmin(), can = canEdit('kpi', r);
  var bobot = Math.round(num(v(r, 'Bobot')) * 1000) / 10;
  var capOf = function () { var c = v(r, 'Capaian (%)'); return c === '' || c === null ? null : Math.round(num(c) * 1000) / 10; };
  var w = el('span', { class: 'pill' }), bar = el('i'), pct = el('b');
  function upw() { var c = capOf(); w.className = 'pill ' + (c === null ? 's-wait' : c >= 80 ? 's-ok' : 's-bad'); w.textContent = c === null ? 'Skor –' : 'Skor ' + (num(v(r, 'Bobot')) * c).toFixed(1) + '%';
    bar.style.width = Math.min(100, c || 0) + '%'; bar.style.background = c === null ? '#C9CCDA' : c >= 80 ? '#2E7D57' : '#B8924A'; pct.textContent = c === null ? 'Belum diisi' : c + '%'; if (onChange) onChange(); }
  var capIn = el('input', { type: 'number', min: 0, max: 200, step: 'any', style: 'text-align:right', value: capOf() === null ? '' : capOf() });
  if (!can) capIn.disabled = true;
  capIn.addEventListener('change', function () { var x = capIn.value === '' ? '' : Number(capIn.value); setv(r, 'Capaian (%)', x === '' ? '' : x / 100); upw(); save('kpi', r, 'Capaian (%)', x); });
  var bobotEl;
  if (admin) {
    var bIn = el('input', { type: 'number', min: 0, max: 100, step: 'any', style: 'width:70px;text-align:right;padding:4px 8px', value: bobot });
    bIn.addEventListener('change', function () { var x = bIn.value === '' ? 0 : Number(bIn.value); setv(r, 'Bobot', x / 100, x + '%'); upw(); save('kpi', r, 'Bobot', x); });
    bobotEl = el('span', { class: 'tag', style: 'display:flex;align-items:center;gap:6px' }, ['Bobot', bIn, '%']);
  } else bobotEl = el('span', { class: 'tag', text: 'Bobot ' + bobot + '%' });
  var kids = [
    el('div', { class: 'head' }, [bobotEl, w]),
    admin ? el('div', { class: 'tallta' }, [textInput('kpi', r, 'Indikator', 'Indikator', true, null, 'Indikator…')]) : el('div', { class: 'title', text: d(r, 'Indikator') }),
    admin ? el('div', { class: 'tallta', style: 'margin-top:8px' }, [textInput('kpi', r, 'Hasil yang diharapkan', 'Hasil yang diharapkan', true, null, 'Hasil yang diharapkan…')]) : el('div', { class: 'muted', text: d(r, 'Hasil yang diharapkan') }),
    el('div', { class: 'kpibar' }, [el('div', { class: 'track' }, [bar]), pct]),
    el('div', { style: 'margin-top:12px;max-width:220px' }, [el('span', { class: 'fl', text: 'CAPAIAN (%)' }), capIn]),
    el('div', { class: 'tallta', style: 'margin-top:10px' }, [can ? textInput('kpi', r, 'Target numerik', 'Target numerik', true, null, 'Target numerik…') : el('div', null, [el('span', { class: 'fl', text: 'TARGET NUMERIK' }), el('div', { text: d(r, 'Target numerik') || '-' })])]),
    can ? el('div', { style: 'margin-top:10px' }, [textInput('kpi', r, 'Catatan', 'Catatan', true)]) : null
  ];
  if (admin) {
    var js = picSelect('kpi', r, 'Jabatan', 'Jabatan pemilik KPI');
    var sel = js.querySelector('select'); sel.addEventListener('change', function () { var m = PIC_LIST.filter(function (x) { return x.jabatan === sel.value; })[0]; var dv = m && m.divisi && m.divisi[0]; if (dv && dv !== d(r, 'Divisi')) { setv(r, 'Divisi', dv); save('kpi', r, 'Divisi', dv); } setTimeout(render, 600); });
    var del = el('button', { class: 'btn ghost danger', text: 'Hapus KPI' }), armed = false;
    del.addEventListener('click', function () {
      if (!armed) { armed = true; del.textContent = 'Yakin hapus? Klik lagi'; setTimeout(function () { armed = false; del.textContent = 'Hapus KPI'; }, 4000); return; }
      del.disabled = true; SB.rpc('ag_delete_row', { p_row: r._row }).then(function (res) { if (res.error) { toast('Gagal: ' + errMsg(res.error), true); del.disabled = false; return; } toast('KPI dihapus ✓'); load(); });
    });
    kids.push(el('div', { style: 'margin-top:12px' }, [js]));
    kids.push(el('div', { class: 'row-acts' }, [del]));
  }
  upw();
  var card = el('div', { class: 'card pc' }, kids);
  setTimeout(function () { card.querySelectorAll('.tallta textarea').forEach(autoGrow); }, 0);
  return card;
}
// textarea ikut memanjang sesuai isi
function autoGrow(ta) {
  var fit = function () { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, 84) + 'px'; };
  ta.addEventListener('input', fit); fit();
}
function kpiAddForm() {
  var box = el('div', { class: 'card formcard', style: 'margin-top:18px' }), form = el('div', { style: 'display:none;margin-top:14px' });
  var toggle = el('button', { class: 'btn ghost', text: '+ Tambah KPI untuk jabatan', onclick: function () { form.style.display = form.style.display === 'none' ? 'block' : 'none'; } });
  var jab = el('select'); picOptions('').forEach(function (o) { jab.appendChild(el('option', { value: o[0], text: o[0] ? o[1] : '— pilih jabatan —' })); });
  if (KPI_JAB !== 'Semua') jab.value = KPI_JAB;
  var ind = el('input', { type: 'text', placeholder: 'Contoh: Ketepatan waktu laporan' }), bb = el('input', { type: 'number', min: 0, max: 100, placeholder: 'mis. 20' });
  var has = el('input', { type: 'text', placeholder: 'Hasil yang diharapkan' }), tgt = el('input', { type: 'text', placeholder: 'mis. 100% tepat waktu' });
  var f = function (l, i, full) { return el('div', { style: full ? 'grid-column:1/-1' : '' }, [el('span', { class: 'fl', text: l.toUpperCase() }), i]); };
  form.appendChild(el('div', { class: 'two' }, [f('Jabatan pemilik', jab), f('Bobot (%)', bb), f('Indikator', ind, true), f('Hasil yang diharapkan', has, true), f('Target numerik', tgt, true)]));
  var sub = el('button', { class: 'btn gold', style: 'margin-top:14px', text: 'Simpan KPI' });
  sub.addEventListener('click', function () {
    if (!jab.value || !ind.value.trim() || bb.value === '') { toast('Lengkapi: jabatan, indikator, dan bobot', true); return; }
    var m = PIC_LIST.filter(function (x) { return x.jabatan === jab.value; })[0];
    sub.disabled = true; KPI_JAB = jab.value;
    add('kpi', { 'Jabatan': jab.value, 'Divisi': (m && m.divisi && m.divisi[0]) || '', 'Indikator': ind.value.trim(), 'Bobot': bb.value, 'Hasil yang diharapkan': has.value.trim(), 'Target numerik': tgt.value.trim() }, 'KPI ditambahkan ✓');
  });
  form.appendChild(sub);
  box.appendChild(toggle); box.appendChild(form);
  return box;
}
