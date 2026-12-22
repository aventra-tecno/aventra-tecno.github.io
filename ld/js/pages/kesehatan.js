// Aventra Leads · Cek Kesehatan (v1.61.0) — semua bagian penting diperiksa otomatis dari data asli
import { api } from '../api.js';
import { esc, num, waktu, icon, $ } from '../ui.js';

const JAM = 3600e3;
const lalu = (iso) => {
  if (!iso) return 'belum pernah';
  const m = Math.max(0, (Date.now() - Date.parse(iso)) / 60e3);
  if (m < 2) return 'baru saja';
  if (m < 60) return `${Math.round(m)} menit lalu`;
  if (m < 48 * 60) return `${Math.round(m / 60)} jam lalu`;
  return `${Math.round(m / 1440)} hari lalu`;
};
const ke = (tab) => `#/pengaturan?tab=${tab}`;

// hasil pemeriksaan → daftar { s: ok|warn|bad|info, grup, judul, ket, aksi?: [label, href] }
export function nilai(d) {
  const out = [];
  const add = (s, grup, judul, ket, aksi) => out.push({ s, grup, judul, ket, aksi });
  const M = d.meta || {};

  // ---- langganan
  const sampai = d.langganan?.sampai ? Date.parse(d.langganan.sampai) : null;
  if (sampai == null) add('info', 'Langganan', 'Masa langganan', 'Belum ada tanggal berakhir.');
  else if (sampai < Date.now()) add('bad', 'Langganan', 'Langganan habis', `Berakhir ${waktu(d.langganan.sampai)}. Fitur dikunci sampai diperpanjang.`, ['Perpanjang', ke('langganan')]);
  else if (sampai - Date.now() < 7 * 24 * JAM) add('warn', 'Langganan', 'Langganan segera habis', `Berakhir ${waktu(d.langganan.sampai)}.`, ['Perpanjang', ke('langganan')]);
  else add('ok', 'Langganan', 'Langganan aktif', `Sampai ${waktu(d.langganan.sampai)}.`);

  // ---- nomor WhatsApp
  const nomor = d.nomor || [];
  if (!nomor.length) add('bad', 'WhatsApp', 'Belum ada nomor WA', 'Tambah nomor CS dan scan QR supaya chat tercatat.', ['Tambah nomor', ke('wa')]);
  nomor.filter((n) => n.aktif !== false).forEach((n) => {
    const g = 'WhatsApp', j = `Nomor ${n.label}`;
    const diam = n.status === 'terhubung' && n.pesan_at && Date.now() - Date.parse(n.pesan_at) > 3 * JAM;
    if (!n.status) return add('bad', g, j, 'Belum pernah di-scan QR. Chat nomor ini tidak tercatat.', ['Scan QR', ke('wa')]);
    if (['keluar', 'error'].includes(n.status)) return add('bad', g, j, `Terputus${n.info ? `: ${esc(String(n.info).replace(/[.\s]+$/, ''))}` : ''}. Scan ulang supaya chat tercatat lagi.`, ['Scan ulang', ke('wa')]);
    if (n.status !== 'terhubung') return add('warn', g, j, `Sedang menyambung (${esc(n.status)}). Kalau lebih dari 10 menit, scan ulang.`, ['Lihat', ke('wa')]);
    if (diam) return add('warn', g, j, `Tersambung tapi tidak ada pesan masuk sejak ${lalu(n.pesan_at)}. Kalau di HP ada chat, scan ulang nomor ini.`, ['Scan ulang', ke('wa')]);
    if (n.masuk_24j >= 3 && !n.cs_24j) return add('bad', g, j, `${num(n.masuk_24j)} pesan pelanggan 24 jam terakhir, tapi balasan CS tidak ada yang tercatat. Kalau CS sudah membalas dari HP, scan ulang nomor ini.`, ['Scan ulang', ke('wa')]);
    if (d.format_order?.ada && n.masuk_7h >= 30 && !n.closing_7h) return add('warn', g, j, `${num(n.masuk_7h)} pesan masuk 7 hari, tapi belum ada closing terbaca. Cek apakah CS masih memakai format order yang diatur.`, ['Cek format', ke('pantau')]);
    add('ok', g, j, `Tersambung · 24 jam: ${num(n.masuk_24j)} pesan masuk, ${num(n.cs_24j)} balasan CS${d.format_order?.ada ? ` · ${num(n.closing_7h)} closing 7 hari` : ''}.`);
  });

  // ---- closing
  if (!d.format_order?.ada) add('warn', 'Closing', 'Format order belum diatur', 'Closing dari chat tidak bisa dihitung otomatis sebelum format order diisi.', ['Atur', ke('pantau')]);
  else add('ok', 'Closing', 'Format order diatur', 'Closing dibaca otomatis dari isi chat.');

  // ---- Meta
  if (!M.pixel_id || !M.token) add('bad', 'Meta', 'Pixel & token belum lengkap', `${!M.pixel_id ? 'Pixel ID belum diisi. ' : ''}${!M.token ? 'Token Conversions API belum diisi. ' : ''}Event Lead & Purchase tidak terkirim ke Meta.`, ['Lengkapi', ke('meta')]);
  else {
    if (M.mode_tes) add('warn', 'Meta', 'Mode tes masih aktif', `Kode ${esc(M.mode_tes)}: event hanya masuk tab Test events, tidak dihitung iklan.`, ['Matikan', ke('meta')]);
    if (M.event_gagal_7h) add(M.event_ok_7h ? 'warn' : 'bad', 'Meta', `${num(M.event_gagal_7h)} event gagal (7 hari)`, M.gagal_terakhir ? `Terakhir ${waktu(M.gagal_terakhir.at)} · ${esc(M.gagal_terakhir.event)}: ${esc(M.gagal_terakhir.pesan || '')}` : 'Lihat rinciannya di Log Event Meta.', ['Log Event', '#/log']);
    else if (M.event_ok_7h) add('ok', 'Meta', 'Event terkirim ke Meta', `${num(M.event_ok_7h)} event berhasil 7 hari terakhir · terakhir ${lalu(M.event_terakhir)}.`);
    else add('info', 'Meta', 'Belum ada event 7 hari', 'Belum ada Lead atau Purchase yang dikirim minggu ini.');
    if (M.lead_tertahan) add('warn', 'Meta', `${num(M.lead_tertahan)} Lead belum terkirim`, 'Chat dari iklan yang sudah memenuhi batas tahap, tapi event Lead-nya belum dikirim (batas Meta 7 hari).', ['Kirim sekarang', ke('meta')]);
    if (M.purchase_tertahan) add('warn', 'Meta', `${num(M.purchase_tertahan)} Purchase belum terkirim`, 'Ada closing dari iklan yang sudah lunas tapi Purchase-nya belum diterima Meta.', ['Lihat Leads', '#/leads']);
    if (M.lead_event === false) add('info', 'Meta', 'Event Lead dimatikan', 'Hanya Purchase yang dikirim ke Meta.');
  }
  if (!M.ads_akun || !M.ads_token) add('info', 'Meta', 'Data iklan Meta belum disambungkan', 'Spend, CPA, dan funnel aktual butuh akun iklan + token.', ['Sambungkan', ke('meta')]);
  else if (!M.sync_at || Date.now() - Date.parse(M.sync_at) > 2 * JAM) add('warn', 'Meta', 'Data iklan tidak tersinkron', `Sinkron terakhir ${lalu(M.sync_at)}${M.sync_info ? ` · ${esc(M.sync_info)}` : ''}. Biasanya tiap 30 menit.`, ['Cek', ke('meta')]);
  else add('ok', 'Meta', 'Data iklan tersinkron', `Terakhir ${lalu(M.sync_at)}.`);

  // ---- landing page
  if (d.landing?.klik_7h) add('ok', 'Landing page', 'Klik tombol WA tercatat', `${num(d.landing.klik_7h)} klik 7 hari · terakhir ${lalu(d.landing.klik_terakhir)}.`);
  else if (d.landing?.klik_terakhir) add('warn', 'Landing page', 'Tidak ada klik 7 hari', `Klik terakhir ${lalu(d.landing.klik_terakhir)}. Kalau iklan ke website masih jalan, cek script di landing page.`, ['Cek pemasangan', ke('pasang')]);
  else add('info', 'Landing page', 'Belum ada klik dari landing page', 'Wajar kalau hanya memakai iklan Click to WhatsApp.');

  // ---- notifikasi
  if (d.telegram) add('ok', 'Notifikasi', 'Telegram tersambung', `${num(d.telegram)} tujuan aktif.`);
  else add('info', 'Notifikasi', 'Telegram belum disambungkan', 'Opsional: notifikasi nomor terputus/diam, chat belum dibalas, temuan Pantau.', ['Sambungkan', ke('notif')]);
  return out;
}
export const hitungStatus = (items) => ({ bad: items.filter((x) => x.s === 'bad').length, warn: items.filter((x) => x.s === 'warn').length });

const IK = { ok: 'check', warn: 'alert', bad: 'x', info: 'info' };
export function daftarHtml(items) {
  const grup = [...new Set(items.map((x) => x.grup))];
  const urut = { bad: 0, warn: 1, info: 2, ok: 3 };
  return grup.map((g) => `<div class="card kh-grup"><h3>${esc(g)}</h3>${items.filter((x) => x.grup === g).sort((a, b) => urut[a.s] - urut[b.s]).map((x) => `
    <div class="kh-r ${x.s}"><span class="kh-ik">${icon(IK[x.s])}</span><div class="kh-isi"><b>${esc(x.judul)}</b><span>${x.ket}</span></div>
    ${x.aksi ? `<a class="btn sm ${x.s === 'bad' ? 'primary' : ''}" href="${x.aksi[1]}">${esc(x.aksi[0])}</a>` : ''}</div>`).join('')}</div>`).join('');
}

export async function render(el, { state }) {
  const muat = async () => {
    el.innerHTML = '<div class="loading">Memeriksa…</div>';
    let d;
    try { d = await api.cekKesehatan(state.tenant.id); }
    catch (e) { el.innerHTML = `<div class="note bad"><div>${/function|does not exist/i.test(e.message) ? 'Jalankan update-1.59.sql dulu.' : esc(e.message)}</div></div>`; return; }
    const items = nilai(d || {}); const { bad, warn } = hitungStatus(items);
    el.innerHTML = `
      <div class="card kh-hero ${bad ? 'bad' : warn ? 'warn' : 'ok'}">
        <span class="kh-hero-ik">${icon(bad ? 'x' : warn ? 'alert' : 'check')}</span>
        <div><b>${bad ? `${bad} masalah perlu diperbaiki` : warn ? `${warn} hal perlu dicek` : 'Semua berjalan normal'}</b>
          <small>${bad && warn ? `+ ${warn} peringatan · ` : ''}Dicek ${waktu(d?.dicek_at)} dari data asli</small></div>
        <button class="btn sm" id="khUlang">${icon('sync')}Periksa ulang</button>
      </div>
      <div class="kh-list">${daftarHtml(items)}</div>`;
    $('#khUlang', el).onclick = muat;
  };
  await muat();
}
