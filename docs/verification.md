# Laporan Verifikasi — Undian Fakultas UNJANI

- Tanggal: 2026-12-15
- Lingkungan: Windows, Node.js `v25.8.1`, npm `11.21.0`, MariaDB `10.4.32` (XAMPP), Chromium headless via `playwright-cli` (`HeadlessChrome/159`)
- Amendemen yang diverifikasi: **Unit Kerja + Nama** (urutan A–Z memakai Nama) dan **logo resmi di atas latar putih**
- Aplikasi utama: satu proses Express di `127.0.0.1:3000`, database pengembangan `unjani_undian`
- Verifikasi UI amendemen memakai database tes terpisah `unjani_undian_test` dan server sementara di `127.0.0.1:3001` agar data pengembangan tidak terkotori.
- Fixture verifikasi UI: 11 Unit Kerja, 9 peserta aktif (Fakultas Hukum dan Fakultas Psikologi dinonaktifkan), Nama dari fixture, prewinner Mobil 2023 = Budi Santoso (Fakultas Kedokteran) dan Kartika Sari (Fakultas Ekonomi dan Bisnis).

## 1. Test Otomatis

```
npm test
──────── 33 tests, 33 pass, 0 fail
```

Cakupan utama:

- **Unit:** format WIB, hash/verifikasi scrypt, perbandingan CSRF waktu-konstan, pembatasan login, kutipan CSV, netralisasi formula CSV, header/BOM CSV, `cleanUnit` dan `cleanName`.
- **Integrasi database:** CRUD peserta dengan Unit Kerja + Nama, validasi unit duplikat case-insensitive, prewinner tepat 2 dan aktif, audit log, start atomik, urutan A–Z **berdasarkan Nama** (dengan Unit Kerja sebagai pembeda), pemetaan 2 Mobil 2023 + 7 Mobil 2026, 9 spin berurutan, ringkasan, undo, reset, dan penguncian konfigurasi setelah start.
- **Validasi nama saat mulai:** 9 peserta aktif tanpa Nama ditolak `MISSING_PARTICIPANT_NAME`; 9 aktif dengan Nama lengkap dapat memulai.
- **Konkurensi:** dua permintaan spin bersamaan dengan `runId`/`expectedDrawn` yang sama hanya menghasilkan satu draw.
- **HTTP:** `/api/state` hanya berisi field publik, `/api/summary` tidak membocorkan pemenang sebelum selesai, `/api/spin` menolak content-type/origin/state basi, aset front tidak memuat Nama/Unit Kerja/tahun hadiah, route admin terlindungi, cookie `HttpOnly`/`SameSite=Lax`, CSRF 403 tanpa token, login gagal 401, sukses 303, logout menghapus sesi, monitor JSON 401 tanpa sesi, dan CSV admin berisi hasil dengan kolom Unit Kerja + Nama.

Verifikasi tambahan:

- `npm audit --omit=dev` → 0 vulnerability.
- File JavaScript di `src/`, `routes/`, `scripts/`, dan `public/js/` lolos pemeriksaan sintaks.
- `createApp()` menolak `SESSION_SECRET` kosong/singkat dengan pesan yang jelas.

## 2. Uji Browser (Chromium)

Alur berikut memakai UI sungguhan, bukan hanya memanggil service:

1. Halaman login menampilkan logo resmi di atas latar putih. Logo juga tampil di topbar admin dan layar depan. Berkas logo `512×512` termuat; ukuran tampil 80 px (login), 44 px (admin), dan 72 px (layar depan). Favicon memakai logo yang sama.
2. Admin login dengan akun sementara di database tes. Dashboard draft menampilkan tabel **Unit Kerja | Nama | Status | Aksi**, form tambah dengan dua field, peringatan “11 peserta aktif belum memiliki Nama”, dan catatan kesiapan mulai. Tidak ada overflow halaman pada 1920×1080.
3. Perubahan Nama lewat form inline **Fakultas Hukum → Andi Saputra** berhasil; peringatan nama kosong turun dari 11 menjadi 10. Sepuluh Nama lain diisi sebagai fixture database tes agar alur berikutnya cepat.
4. Urutan A–Z di panel admin menjadi **Andi, Budi, Citra, Dewi, Eko, Fitri, Gilang, Hana, Indra, Joko, Kartika** — berdasarkan Nama, bukan Unit Kerja. Setelah 2 unit dinonaktifkan, urutan aktif menjadi **Budi … Kartika**.
5. Dua Unit Kerja dinonaktifkan lewat UI dan dua prewinner dipilih lewat dropdown berlabel `Nama — Unit Kerja`. Tombol **Mulai Undian** aktif; setelah dikonfirmasi, event menjadi `running`, urutan terkunci, dan tabel peserta menjadi baca-saja.
6. Layar depan saat `running`: 9 segmen `MOBIL`, logo baru, tidak ada Nama/Unit Kerja di teks halaman. Halaman muat pada 1920×1080 tanpa scroll vertikal.
7. SPIN pertama dijalankan dengan animasi normal. Modal menampilkan **Budi Santoso**, **Fakultas Kedokteran**, **Mobil 2023**, dan konfeti; data ini tidak dapat dilihat di halaman sebelum hasil. Delapan putaran tersisa diselesaikan lewat request API yang sama dengan yang dipakai front, lalu halaman dimuat ulang untuk memeriksa ringkasan.
8. Ringkasan menampilkan 9 kartu; setiap kartu memuat Nama, Unit Kerja, dan tahun mobil. Kartu pertama dan terakhir adalah Mobil 2023, tujuh lainnya Mobil 2026.
9. Admin monitor menampilkan kolom **No | Nama | Unit Kerja | Status | Hadiah | Waktu (WIB)** dan 9 baris hasil. Tombol undo dijalankan dengan konfirmasi, lalu reset dijalankan dengan konfirmasi. Audit mencatat `event_undo` untuk Kartika Sari (Fakultas Ekonomi dan Bisnis) dan `event_reset` untuk 8 undian; status kembali `draft`, 9 peserta aktif, pilihan prewinner, dan seluruh Nama tetap ada.
10. CSV admin diunduh: header `No,Unit Kerja,Nama,Hadiah,Tahun,Waktu`; baris pertama `1,Fakultas Kedokteran,Budi Santoso,Mobil 2023,2023,...`.
11. 390×844: halaman admin dan layar depan tidak memiliki scroll horizontal; tabel admin memakai container scroll internal (client 314 px, scroll 980 px). Ringkasan menjadi satu kolom. Logo 44 px di admin dan 56 px di layar depan.
12. Console browser: 0 error dan 0 warning pada halaman admin dan depan setelah alur uji. Kontrol yang terlihat pada panel admin draft tidak ada yang lebih rendah dari 44 px.

Catatan cakupan: alur yang tidak berubah sejak implementasi awal—tambah/hapus peserta lewat UI, modal `<dialog>` (Escape dicegah dan fokus kembali ke SPIN), mode `prefers-reduced-motion`, serta pesan error—tetap diverifikasi pada putaran sebelumnya dan/atau oleh 33 test otomatis. Putaran browser amendemen ini berfokus pada UI yang berubah: Unit Kerja/Nama, urutan berdasarkan Nama, prewinner berlabel baru, modal/ringkasan dengan Unit Kerja, monitor, CSV, undo, reset, logo, dan tata letak responsif.

## 3. Checklist UX

- [x] Palet hijau tua + emas, latar gelap, glow halus; tidak memakai emoji sebagai ikon (SVG inline).
- [x] Logo resmi pengguna tampil di atas latar putih pada login, topbar admin, layar depan, dan favicon.
- [x] Font judul Russo One dan body Inter di-host sendiri; tidak ada permintaan CDN saat runtime.
- [x] Tombol utama emas dengan teks hijau gelap; status disabled tetap memiliki teks yang terbaca.
- [x] Fokus keyboard terlihat (outline emas) pada tombol, input, select, dan modal.
- [x] Target sentuh minimal 44×44 px untuk kontrol yang diperiksa.
- [x] Modal memakai `<dialog>` native (focus trap), `aria-modal`, `aria-labelledby`/`aria-describedby` (termasuk Unit Kerja); Escape dicegah agar operator tidak menutup hasil tanpa sengaja.
- [x] Status dinamis memakai `role="status"`/`aria-live`; error memakai `role="alert"`.
- [x] `prefers-reduced-motion` menonaktifkan animasi panjang dan konfeti.
- [x] Responsif 390–1920 px; tidak ada scroll horizontal halaman.
- [x] Konfirmasi sebelum start, undo, reset, dan hapus.
- [x] Umpan balik sukses/gagal admin ditampilkan dan dapat ditutup otomatis.
- [x] Kontras kombinasi utama dihitung:
  - teks `#F0F4F1` pada latar `#062E1B` = 13,37:1
  - muted `#A3B9A9` pada `#0C3B24` = 6,04:1, pada panel campuran ≈ 5,21:1
  - emas `#F5C518` pada `#0C3B24` = 7,73:1
  - teks tombol `#062E1B` pada emas `#F5C518` = 9,11:1
  - label krem `#F0F4F1` pada segmen hijau roda `#0B6F36` = 5,66:1
  - label gelap pada segmen emas roda = 9,11:1
  - badge hijau `#2FBF71` pada latar tint 5% = 4,82:1
  - teks error `#FECACA` pada `#3A1B1B` = 10,73:1
  - teks tombol disabled pada latar disabled ≈ 6,05:1

Catatan: rasio dihitung dari nilai warna CSS; tidak dilakukan audit WCAG otomatis menyeluruh. Satu Nama yang diuji lewat UI diisi manual; 10 Nama lain menggunakan fixture database tes.

## 4. Yang Belum Diverifikasi

- Deploy nyata ke CentOS/AApanel, Nginx, dan HTTPS. Konfigurasi terdokumentasi di README, tetapi lingkungan tersebut tidak tersedia di sesi ini.
- Node.js 20 LTS belum dijalankan langsung; verifikasi runtime memakai Node 25.8.1. Kode memakai fitur yang tersedia di Node 20 (ESM, `node:test`, `fetch`, `crypto.scrypt`) dan tidak memakai API khusus Node 25.
- MySQL 8 belum dijalankan langsung; database lokal adalah MariaDB 10.4. Schema ditulis kompatibel untuk keduanya, termasuk migrasi kolom peserta.
- Pengujian di Firefox/Safari.
- Pengujian dua perangkat fisik terpisah (admin dan proyektor). Pengujian browser memakai dua tab pada server yang sama; semua status tetap berasal dari server.
- Uji beban/volume besar atau beberapa proses Node. Rancangan ini sengaja satu proses dan satu event.
- Rate limit login yang mencapai blokir 429 di browser; pembatasan diuji sebagai unit test.

## 5. Keadaan Lokal Setelah Verifikasi

- Database pengembangan `unjani_undian` sudah dimigrasikan: 11 Unit Kerja aktif, kolom Nama masih kosong dan siap diisi lewat panel admin, 9 hadiah, event `draft`, tanpa draw/prewinner dari verifikasi ini. Akun admin yang sudah ada dipertahankan; tidak ada password default di repo.
- Server pengembangan berjalan di `http://127.0.0.1:3000`; database tes dan server sementara port 3001 sudah dihentikan setelah verifikasi.
- Database tes `unjani_undian_test` terpisah dan tidak dipakai aplikasi.
