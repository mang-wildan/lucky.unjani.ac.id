# Laporan Verifikasi — Undian Fakultas UNJANI

- Tanggal: 2026-12-16
- Lingkungan: Windows, Node.js `v25.8.1`, npm `11.21.0`, MariaDB `10.4.32` (XAMPP), Chromium headless via `playwright-cli` (`HeadlessChrome/159`)
- Amendemen yang diverifikasi: **Unit Kerja + Nama** untuk urutan A–Z, **hasil publik tanpa Nama** (hanya Unit Kerja + hadiah), **latar putih**, dan logo resmi di atas latar putih
- Aplikasi utama: satu proses Express di `127.0.0.1:3000`, database pengembangan `unjani_undian`
- Verifikasi UI memakai database tes terpisah `unjani_undian_test` dan server sementara di `127.0.0.1:3001` agar data pengembangan tidak terkotori.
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
- **HTTP:** `/api/state` hanya berisi field publik; `/api/spin` dan `/api/summary` tidak memuat Nama peserta (bahkan setelah spin); `/api/summary` tidak membocorkan pemenang sebelum selesai; aset front tidak memuat Nama/Unit Kerja/tahun hadiah; route admin terlindungi; cookie `HttpOnly`/`SameSite=Lax`; CSRF 403 tanpa token; login gagal 401; sukses 303; logout menghapus sesi; monitor JSON 401 tanpa sesi; CSV admin berisi Unit Kerja + Nama.

Verifikasi tambahan:

- `npm audit --omit=dev` → 0 vulnerability.
- File JavaScript di `src/`, `routes/`, `scripts/`, dan `public/js/` lolos pemeriksaan sintaks.
- `createApp()` menolak `SESSION_SECRET` kosong/singkat dengan pesan yang jelas.

## 2. Uji Browser (Chromium)

Verifikasi tema dan tampilan hasil pada 2026-12-16:

1. Login admin dengan akun sementara di database tes. Halaman login berlatar putih (`rgb(255, 255, 255)`) dengan teks gelap. Logo resmi tampil dengan latar putih dan bayangan tipis; berkas `512×512` termuat (80 px di login, 44 px di admin, 72 px di layar depan). Favicon memakai logo yang sama.
2. Dashboard admin memakai latar putih, panel putih dengan border hijau-abu, teks gelap, input putih, dan tombol utama emas. Tidak ada overflow halaman pada 1920×1080. Tombol dan input yang terlihat memenuhi tinggi minimal 44 px; console 0 error/0 warning.
3. Layar depan saat `running` berlatar putih (tanpa gradient gelap). Roda hijau-emas, panel kontrol putih, dan tombol SPIN emas tetap terbaca. Halaman muat pada 1920×1080 tanpa scroll.
4. SPIN pertama dijalankan dengan animasi normal. Modal hasil berlatar putih menampilkan **Fakultas Kedokteran** dan **Mobil 2023**; tidak ada elemen nama di modal, tidak ada nama peserta di teks halaman, dan konfeti tetap tampil. Respons API publik juga tidak mengirim nama.
5. Delapan putaran tersisa diselesaikan lewat request API yang sama dengan front, lalu halaman dimuat ulang. Ringkasan menampilkan 9 kartu berisi **Unit Kerja + hadiah**; tidak ada Nama. Pada 1920×1080 ringkasan 3 kolom; pada 768 px 2 kolom; pada 390 px 1 kolom. `scrollWidth` sama dengan lebar viewport di ketiga ukuran.
6. Ringkasan API yang diambil dari browser hanya berisi field `turnNo`, `unit`, `year`, dan `label`; tidak ada nama peserta.
7. Panel admin draft setelah reset menampilkan input Unit Kerja/Nama putih, tombol aksi berwarna, dan tabel bergaya terang. Tabel tetap memakai scroll internal di layar sempit (client 314 px, scroll 980 px pada 390 px) tanpa membuat halaman melebar.
8. Nama peserta tetap tersedia di panel admin (tabel peserta, urutan A–Z, pilihan prewinner, monitor, dan CSV) untuk kebutuhan panitia. Yang tidak memuat nama adalah layar hasil publik dan API publik.

Catatan cakupan: alur yang tidak berubah—9 spin lewat UI, undo, reset, tambah/hapus peserta lewat UI, modal `<dialog>`/Escape/fokus, `prefers-reduced-motion`, dan unduhan CSV—sudah diverifikasi pada putaran sebelumnya dan tetap dicakup oleh 33 test otomatis. Putaran browser ini berfokus pada perubahan terbaru: latar putih, logo, tampilan hasil tanpa Nama, serta API publik.

## 3. Checklist UX

- [x] Latar putih pada layar depan, login, dan admin; teks gelap; aksen hijau–emas.
- [x] Logo resmi pengguna tampil di atas latar putih pada login, topbar admin, layar depan, dan favicon.
- [x] Font judul Russo One dan body Inter di-host sendiri; tidak ada permintaan CDN saat runtime.
- [x] Tombol utama emas terang dengan teks hijau gelap; status disabled tetap terbaca.
- [x] Fokus keyboard terlihat (outline emas gelap) pada tombol, input, select, dan modal.
- [x] Target sentuh minimal 44×44 px untuk kontrol yang diperiksa.
- [x] Modal memakai `<dialog>` native (focus trap), `aria-modal`, `aria-labelledby`/`aria-describedby`; Escape dicegah agar operator tidak menutup hasil tanpa sengaja.
- [x] Status dinamis memakai `role="status"`/`aria-live`; error memakai `role="alert"`.
- [x] `prefers-reduced-motion` menonaktifkan animasi panjang dan konfeti.
- [x] Responsif 390–1920 px; tidak ada scroll horizontal halaman.
- [x] Konfirmasi sebelum start, undo, reset, dan hapus.
- [x] Umpan balik sukses/gagal admin ditampilkan dan dapat ditutup otomatis.
- [x] Hasil publik menampilkan Unit Kerja + hadiah; Nama peserta tidak ditampilkan dan tidak dikirim ke front.
- [x] Kontras kombinasi utama dihitung:
  - teks `#0B2A1C` pada latar `#FFFFFF` = 15,42:1
  - muted `#4F6357` pada `#FFFFFF` = 6,45:1; pada surface-2 `#F5F9F6` = 6,07:1
  - emas gelap `#8A6500` pada `#FFFFFF` = 5,33:1
  - hijau `#127342` pada `#FFFFFF` = 5,90:1
  - teks tombol `#052416` pada emas `#F5C518` = 10,14:1
  - label krem `#F0F4F1` pada segmen hijau roda `#0B6F36` = 5,66:1
  - teks error `#8A1C1C` pada `#FDECEC` = 8,12:1

Catatan: rasio dihitung dari nilai warna CSS; tidak dilakukan audit WCAG otomatis menyeluruh. Semua teks DOM memakai warna gelap; elemen terang hanya roda kanvas dan aksen.

## 4. Yang Belum Diverifikasi

- Deploy nyata ke CentOS/AApanel, Nginx, dan HTTPS. Konfigurasi terdokumentasi di README, tetapi lingkungan tersebut tidak tersedia di sesi ini.
- Node.js 20 LTS belum dijalankan langsung; verifikasi runtime memakai Node 25.8.1. Kode memakai fitur yang tersedia di Node 20 (ESM, `node:test`, `fetch`, `crypto.scrypt`) dan tidak memakai API khusus Node 25.
- MySQL 8 belum dijalankan langsung; database lokal adalah MariaDB 10.4. Schema ditulis kompatibel untuk keduanya, termasuk migrasi kolom peserta.
- Pengujian di Firefox/Safari.
- Pengujian dua perangkat fisik terpisah (admin dan proyektor). Pengujian browser memakai dua tab pada server yang sama; semua status tetap berasal dari server.
- Uji beban/volume besar atau beberapa proses Node. Rancangan ini sengaja satu proses dan satu event.
- Rate limit login yang mencapai blokir 429 di browser; pembatasan diuji sebagai unit test.
- Uji visual ulang undo/reset/CRUD/CSV setelah perubahan tema tidak diulang; alur tersebut sudah diverifikasi di browser sebelum perubahan tema dan tercakup test otomatis.

## 5. Keadaan Lokal Setelah Verifikasi

- Database pengembangan `unjani_undian` tidak direset: data operator—9 peserta aktif bernama, 2 pilihan prewinner, event `running` dengan 1 undian selesai—dipertahankan. Akun admin yang sudah ada juga dipertahankan; tidak ada password default di repo.
- Server pengembangan dijalankan ulang dengan kode terbaru di `http://127.0.0.1:3000`; database tes dan server sementara port 3001 sudah dihentikan setelah verifikasi.
- Database tes `unjani_undian_test` terpisah dan tidak dipakai aplikasi.
