# Aventra Agenda — aplikasi Windows (tray)

Pendamping web **Aventra Agenda** (https://app.aventra.id/agenda/). Setelah dipasang, aplikasi jalan otomatis saat Windows menyala dan hanya tampil sebagai ikon di pojok kanan bawah (show hidden icons). Popup muncul di pojok kanan bawah layar untuk pengingat **divisi sendiri** dan pengingat **Semua**.

- Login memakai email & password yang sama dengan web. Password dibuat di web: **Belum punya password? Buat akun**.
- Alamat Supabase diambil otomatis dari `https://app.aventra.id/agenda/config.json`, jadi installer tidak perlu dibangun ulang bila database berubah.
- Popup: **Selesai** atau **Tunda** 10 menit / 30 menit / 1 jam. Bunyi diulang tiap menit (maksimal 4 kali).
- Jika PC mati saat jadwal tiba, popup tetap muncul begitu PC menyala (maksimal 12 jam terlambat).
- Menu klik kanan ikon: lihat pengingat saya, buka web (tambah/ubah), cek sekarang, uji popup, jeda, autostart, ganti akun, keluar.

## Build
Otomatis: setiap ada perubahan di folder `agenda-desktop/`, workflow **Build Aventra Agenda Desktop** membangun installer di Windows lalu menaruhnya di Release `agenda-desktop`:
https://github.com/aventra-tecno/aventra-tecno.github.io/releases/download/agenda-desktop/Aventra-Agenda-Setup.exe

Manual (Windows): `npm install` → `npx electron-builder --win dir --x64` → `makensis installer.nsi`.
Coba tanpa install: `npm install` lalu `npm start`.

Installer belum ditandatangani (code signing): saat Windows SmartScreen muncul, klik **More info → Run anyway**.
