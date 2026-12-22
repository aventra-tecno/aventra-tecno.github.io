# aventra-tecno.github.io

Repo ini hanya untuk file `.well-known/assetlinks.json` (bukti kepemilikan aplikasi Android / TWA).
Isi `assetlinks.json` disalin dari repo lama `falcoraea.github.io` (isinya sama selama kunci aplikasi tidak berubah).
Jangan upload `signing.keystore` atau `signing-key-info.txt` ke repo mana pun.

## Aventra Agenda (`/agenda/`)
Pengingat rapat, program kerja, dan lainnya per divisi + data Program Kerja (Raker). Database: Supabase (tabel berawalan `ag_`).
- `agenda/config.json` → isi `supabaseUrl` dan `anonKey` (publishable key saja, jangan service_role).
- Setiap update `agenda/`: naikkan versi di `sw.js` dan `?v=` di `index.html`.
- `agenda-desktop/` → sumber aplikasi tray Windows; installer dibangun otomatis oleh workflow `.github/workflows/agenda-desktop.yml` ke Release `agenda-desktop`.

## SIMPRO Konveksi (`/konveksi/`)
Prototipe sistem order & produksi konveksi (Indokonveksi). Satu file HTML tanpa database; data contoh fiktif tersimpan di browser (localStorage).

## MC Surabaya (`/mcsby/`)
Jadwal order mesin cuci KlinKlin Surabaya (PWA) + invoice PDF per order. Data di Google Sheets lewat Apps Script (`API_URL` di `mcsby/index.html`). Pindahan dari klinklin.online/jadwal/mcsby/.

## Mahyra Relaksia ERP (`/mahyra/`)
Portal Office (`/mahyra/office`), Portal Terapis (`/mahyra/terapis`), Leads Manager (`/mahyra/leads.html`), Kalkulator Gaji (`/mahyra/kalkulator`).
Database: Supabase Mahyra (anon/publishable key saja di HTML). Service worker `mahyra/sw.js` cakupannya hanya `/mahyra/`.
Pindahan dari mahyrarelaksia.com (landing page tetap di sana). Skrip SQL & Edge Function tidak ditaruh di repo publik ini.

## Aventra Keuangan (`/keuangan/`)
Finance & admin untuk semua bisnis: cek bukti transfer, approve, omzet per bisnis dan total. Order manual dicatat admin di `/agenda/` (menu Buat Order & Order Manual, `agenda/js/order.js`).
Login & database memakai Supabase Agenda (`agenda/config.json`, tabel berawalan `keu_`); tombolnya muncul di menu `/agenda/` untuk akun yang diberi akses.
Sumber order: ERP Mahyra (lewat penghubung antar database, `jembatan_keuangan` di Supabase Mahyra), aplikasi MC Surabaya (Apps Script), dan order manual (`keu_manual`).
Buku Kas, Kas Bank & Laporan ada di `keuangan/kas.js`. Laporan Mahyra memakai rumus dari `mahyra/office.html` langsung (daftar `FUNGSI_ERP`), jadi jangan ganti nama fungsi itu di office.html tanpa menyesuaikan `kas.js`.
Kunci penghubung & Apps Script tersimpan di database. Skrip SQL tidak ditaruh di repo publik ini.
Setiap update: naikkan versi di `sw.js` (CACHE + SHELL) dan `?v=` di `index.html`.
