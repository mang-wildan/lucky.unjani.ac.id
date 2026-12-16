# Undian Fakultas UNJANI

Aplikasi web seremonial undian hadiah fakultas UNJANI. Admin mengisi **Nama** untuk peserta dari **11 Unit Kerja** yang terdaftar, menyiapkan **9 peserta aktif**, menetapkan diam-diam **2 penerima Mobil 2023**, dan 7 peserta aktif lainnya menerima Mobil 2026. Urutan A–Z dihitung server dari **Nama** (Unit Kerja sebagai pembeda bila Nama sama). Layar depan berlatar putih hanya memperlihatkan roda berlabel "MOBIL", progres tanpa nama, modal hasil berisi **Unit Kerja + hadiah**, dan ringkasan 9 pemenang berdasarkan Unit Kerja.

## Fitur

- Login admin satu akun (password scrypt, sesi, CSRF, batas percobaan login).
- CRUD peserta dengan kolom **Unit Kerja** dan **Nama**, aktif/nonaktif, serta validasi tepat 9 peserta aktif yang semuanya bernama saat mulai.
- Pemilihan rahasia 2 penerima Mobil 2023 dari peserta aktif.
- Urutan undian A–Z berdasarkan **Nama** dihitung server dan dibekukan saat acara dimulai.
- Roda proyektor dengan segmen `MOBIL` sebanyak sisa hadiah, tombol SPIN, animasi 5–8 putaran `easeOutQuart` ±4,5 detik, modal hasil, konfeti, dan ringkasan akhir.
- Backend sebagai satu-satunya penentu pemenang; spin berjalan dalam transaksi dengan row lock dan constraint unik.
- Monitor admin real-time sederhana, undo undian terakhir, reset acara, audit log, dan ekspor CSV.
- Tema latar putih dengan aksen hijau–emas UNJANI, logo resmi di atas latar putih, font self-hosted, responsif, fokus keyboard terlihat, dan `prefers-reduced-motion`.
- Tidak memakai `localStorage`/`sessionStorage` sebagai database; tidak ada CDN runtime.

## Teknologi

- Node.js 20+ (lokal diuji dengan Node 25)
- Express 5, EJS, `mysql2`, `express-session`, `helmet`, `dotenv`
- MySQL 8 atau MariaDB 10.4+ (lokal diuji dengan MariaDB 10.4 dari XAMPP)
- Frontend: HTML, CSS, JavaScript modul tanpa build step

## Struktur Proyek

```text
server.js                 entry point
src/                      config, koneksi DB, auth, logika undian, validasi, CSV
routes/                   API publik dan route admin
views/                    template EJS login + dashboard admin
public/                   index.html, CSS, JS front/admin, font, gambar/logo, favicon
database/                 schema.sql, seed.sql, migrations/
scripts/                  setup database dan pembuatan akun admin
tests/                    unit test + integration test
docs/                     design doc, implementation plan, laporan verifikasi
```

## Menjalankan di Lokal (XAMPP/Windows)

Prasyarat: Node.js 20+, npm, dan MySQL/MariaDB yang berjalan. Di XAMPP, nyalakan MySQL dari XAMPP Control Panel.

1. Install dependensi:

   ```powershell
   npm ci
   ```

2. Buat database aplikasi dan database tes:

   ```powershell
   & 'C:\xampp\mysql\bin\mysql.exe' -u root -e "CREATE DATABASE IF NOT EXISTS unjani_undian CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; CREATE DATABASE IF NOT EXISTS unjani_undian_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```

   Nama database bisa berbeda; sesuaikan isi `.env`. Database tes harus berakhiran `_test`.

3. Salin `.env.example` menjadi `.env`, lalu isi kredensial MySQL dan `SESSION_SECRET` acak minimal 32 karakter.

   ```powershell
   Copy-Item .env.example .env
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Untuk XAMPP lokal, biasanya `DB_USER=root` dan `DB_PASSWORD=` (kosong). Untuk produksi, jangan memakai root.

4. Terapkan schema dan seed:

   ```powershell
   npm run db:setup
   ```

   Seed membuat 11 Unit Kerja (semua aktif) dengan kolom **Nama masih kosong**, 9 unit hadiah (7 Mobil 2026 + 2 Mobil 2023), dan event berstatus `draft`. Isi Nama lewat panel admin sebelum memulai undian. Seed aman dijalankan ulang; peserta hanya diisi jika tabel kosong, dan setup ulang tidak mereset hasil acara.

   Untuk database yang dibuat sebelum koreksi Unit Kerja + Nama, jalankan migrasi sekali:

   ```powershell
   Get-Content -Raw database/migrations/001-unit-kerja-dan-nama.sql |
     & 'C:\xampp\mysql\bin\mysql.exe' -u root -D unjani_undian
   ```

5. Buat akun admin:

   ```powershell
   npm run admin:create -- admin
   ```

   Perintah ini meminta password dua kali tanpa menampilkannya. Password minimal 10 karakter. Untuk otomasi:

   ```powershell
   $env:ADMIN_PASSWORD = 'Password-Kuat-Anda-123'
   npm run admin:create -- admin
   Remove-Item Env:ADMIN_PASSWORD
   ```

   Script yang sama dapat dipakai untuk mengganti password akun yang sudah ada. Tidak ada password default di kode.

6. Jalankan:

   ```powershell
   npm start
   ```

   atau `npm run dev` untuk restart otomatis saat file server berubah.

   - Layar depan: `http://127.0.0.1:3000/`
   - Admin: `http://127.0.0.1:3000/admin`

## Alur Operator

1. Login di `/admin`.
2. Pada panel **Peserta**, isi kolom **Nama** untuk setiap Unit Kerja yang ikut, lalu nonaktifkan 2 Unit Kerja yang tidak ikut sehingga tersisa **9 peserta aktif** yang semuanya bernama.
3. Pada panel **Pemenang Mobil 2023**, pilih dua peserta aktif yang berbeda (label `Nama — Unit Kerja`) lalu simpan. Pilihan ini hanya tampil di admin.
4. Tekan **Mulai Undian** dan konfirmasi. Peserta, urutan A–Z, dan pilihan 2023 dikunci.
5. Buka layar depan di proyektor. Tekan **SPIN**; setelah animasi selesai, modal menampilkan Unit Kerja dan hadiah. Nama peserta tidak ditampilkan di layar depan. Progres dan sisa hadiah berkurang.
6. Pantau hasil di panel **Monitor** admin. Panel ini memperbarui diri saat halaman admin terlihat.
7. Bila perlu, **Batalkan Undian Terakhir** atau **Reset Acara** (keduanya dengan konfirmasi).
8. **Ekspor CSV** mengunduh hasil yang sudah ada (kolom Unit Kerja dan Nama) dan tercatat di audit log.

Catatan perilaku:

- **Mulai** hanya bisa saat status `draft`, tepat 9 peserta aktif, semua peserta aktif memiliki Nama, 2 prewinner aktif, dan stok hadiah sesuai.
- **Undo** menghapus draw terakhir. Assignment tetap; event yang tadinya `finished` kembali `running`.
- **Reset** menghapus semua draw dan assignment, status kembali `draft`. Peserta, status aktif, pilihan prewinner, dan audit log dipertahankan.
- Setelah semua 9 undian selesai, layar depan menampilkan ringkasan 9 pemenang.
- Nama peserta tidak pernah dikirim ke layar depan. Unit Kerja, urutan, prewinner, dan assignment tidak pernah dikirim ke front sebelum giliran spin-nya.

## Test

```powershell
npm test
```

Test memakai database tes dari `TEST_DB_NAME` (default `unjani_undian_test`) dan **menghapus serta membuat ulang tabel di database tes itu**. Helper menolak nama database yang tidak berakhiran `_test`. Jangan arahkan `TEST_DB_NAME` ke database acara/produksi. Bila database tes belum ada, helper mencoba membuatnya; bila user MySQL tidak punya hak membuat database, buat dulu secara manual.

Yang diperiksa antara lain:

- urutan A–Z berdasarkan Nama (Unit Kerja sebagai pembeda) dan pemetaan prewinner ke Mobil 2023;
- spin berurutan, ringkasan, undo, reset;
- dua spin bersamaan dari state yang sama hanya menghasilkan satu draw;
- start ditolak secara atomik bila konfigurasi tidak lengkap, termasuk peserta aktif yang belum memiliki Nama;
- payload API publik dan aset front tidak membocorkan Nama peserta, Unit Kerja, atau assignment;
- login, cookie, CSRF, logout, route admin, monitor JSON, dan ekspor CSV;
- validasi Unit Kerja/Nama, hash scrypt, pembatasan login, waktu WIB, dan netralisasi formula CSV.

## Keamanan dan Privasi

- Semua query memakai prepared statement.
- Password admin di-hash dengan `scrypt` + salt; verifikasi memakai perbandingan waktu-konstan.
- Sesi admin memakai cookie `HttpOnly`, `SameSite=Lax`, aman saat HTTPS; sesi diregenerasi saat login.
- Semua form admin memiliki CSRF token. Endpoint spin publik hanya menerima JSON same-origin dan tidak mengaktifkan CORS.
- `helmet` mengatur CSP tanpa inline script/style, `frame-ancestors 'none'`, dan header keamanan lain.
- Nama peserta tidak pernah ada di HTML/JS/API publik. Unit Kerja, pemenang 2023, urutan, dan assignment tidak pernah ada di HTML/JS/API publik sebelum hasilnya keluar.
- Error publik dibuat generik; detail error hanya masuk log server.
- Login dibatasi 5 kegagalan per 10 menit per IP (in-memory, satu proses).

## Deploy ke AApanel (CentOS)

Target yang disiapkan: **CentOS + AApanel + Nginx + Node.js 20 LTS + MySQL/MariaDB**.

1. Buat database dan user MySQL untuk aplikasi. Beri user hak penuh hanya pada database aplikasi (dan database tes terpisah bila test akan dijalankan di server).
2. Upload source proyek (tanpa `node_modules` dan `.env`) ke direktori aplikasi, misalnya `/www/wwwroot/undian-unjani`.
3. Install dependensi produksi:

   ```bash
   npm ci --omit=dev
   ```

4. Buat `.env` produksi:

   ```dotenv
   NODE_ENV=production
   HOST=127.0.0.1
   PORT=3000
   TRUST_PROXY=1
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=undian_app
   DB_PASSWORD=GANTI_PASSWORD_DB
   DB_NAME=unjani_undian
   TEST_DB_NAME=unjani_undian_test
   SESSION_SECRET=GANTI_DENGAN_64_HEX_ACAK
   ```

   Batasi izin file, misalnya `chmod 600 .env`.

5. Siapkan database dan admin:

   ```bash
   npm run db:setup
   npm run admin:create -- admin
   ```

   Untuk upgrade dari versi sebelum koreksi Unit Kerja + Nama, terapkan
   `database/migrations/001-unit-kerja-dan-nama.sql` terlebih dahulu ke database
   yang ada, lalu jalankan `npm run db:setup` bila perlu.

6. Di AApanel, buat Node project dengan working directory proyek, start command `npm start`, Node 20+, port `3000`. Jalankan **satu proses** (bukan cluster): sesi admin disimpan di memori proses.
7. Arahkan domain ke reverse proxy Nginx ke `http://127.0.0.1:3000`. Pastikan header berikut diteruskan:

   ```nginx
   location / {
       proxy_pass http://127.0.0.1:3000;
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```

   `Host` dan `X-Forwarded-Proto` penting untuk pengecekan origin spin dan cookie `Secure`. Jangan menunjuk document root Nginx langsung ke root proyek; gunakan reverse proxy ke Node agar `.env` dan source tidak tersaji.
8. Aktifkan SSL/HTTPS di AApanel, lalu uji login admin dan satu spin. Bila memakai HTTPS di belakang proxy, `TRUST_PROXY=1` harus aktif.

Catatan: build dan deploy ke server CentOS/AApanel belum dijalankan di lingkungan ini; verifikasi lokal dilakukan di Windows + XAMPP MariaDB. Detail pengujian ada di [docs/verification.md](docs/verification.md).

## Variabel Lingkungan

| Variabel | Keterangan |
|---|---|
| `NODE_ENV` | `development` atau `production` |
| `HOST` | Alamat bind Node; produksi `127.0.0.1` di belakang proxy |
| `PORT` | Port Node; default `3000` |
| `TRUST_PROXY` | `1` bila berada di belakang Nginx/reverse proxy HTTPS |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Koneksi MySQL aplikasi |
| `DB_POOL_SIZE` | Opsional, jumlah koneksi pool; default 10 |
| `TEST_DB_NAME` | Database tes untuk `npm test`; wajib berakhiran `_test` |
| `SESSION_SECRET` | Wajib, acak minimal 32 karakter |
| `SESSION_NAME` | Nama cookie sesi; default `unjani.sid` |
| `SESSION_HOURS` | Umur sesi admin; default 8 jam |

## Keputusan Desain Singkat

- **9 dari 11 Unit Kerja:** seed tetap 11 Unit Kerja semua aktif dengan Nama kosong; admin mengisi Nama lalu menonaktifkan 2. Acara berjalan dengan 9 peserta aktif, 9 hadiah (7 Mobil 2026 + 2 Mobil 2023), 9 undian, dan ringkasan 9 pemenang.
- **Nama untuk urutan, Unit Kerja untuk hasil:** urutan A–Z dihitung dari Nama. Modal hasil dan ringkasan publik menampilkan Unit Kerja + hadiah tanpa Nama; panel admin tetap menampilkan Nama untuk pengelolaan, dan CSV memuat Unit Kerja + Nama.
- **Rahasia di server:** prewinner hanya disimpan di DB dan hanya tampil di admin. Front tidak pernah menerima urutan, Nama/Unit Kerja, atau peta tahun sebelum hasilnya keluar.
- **Urutan A–Z dibekukan saat mulai:** `assignments` menyimpan snapshot giliran dan hadiah; setelah itu konfigurasi dikunci.
- **Spin setelah animasi:** roda berputar dulu tanpa mengetahui pemenang, lalu front memanggil backend. Ini menghindari pemenang yang sudah tersimpan tetapi belum ditampilkan dan membuat refresh di tengah animasi aman.
- **Dua lapis anti-double-spin:** `runId` + `expectedDrawn` menolak layar basi; row lock event dan unique constraint melindungi integritas di DB.
- **Latar putih, aksen hijau–emas, logo resmi:** logo yang diberikan pengguna dipakai di layar depan, login admin, topbar admin, dan favicon; tombol utama emas dengan teks hijau gelap agar kontras tinggi; font self-hosted dan tidak ada ketergantungan CDN saat acara.
- **Ponytail:** sesi dan throttle login di memori proses, polling alih-alih WebSocket, satu event, dan stok hadiah tetap. Ceiling ini disadari dan dicatat di kode/dokumen.

## Limitasi

- Layar depan tidak memakai PIN sesuai brief "publik". Siapa pun yang mengetahui URL dapat menekan SPIN selama acara berjalan. Bila perlu, tambahkan kunci layar sebelum dipakai di domain publik.
- Satu akun admin; belum ada UI multi-admin/peran.
- Satu event; reset menghapus hasil. Riwayat audit tidak dihapus.
- Stok hadiah tetap dari seed; tidak dapat diubah dari UI. Start menolak bila stok tidak sesuai 7 Mobil 2026 + 2 Mobil 2023.
- Sesi dan throttle login disimpan di memori satu proses. Restart Node membuat admin harus login ulang; hasil acara tetap di MySQL.
- Belum ada migrations framework otomatis. Instalasi baru memakai schema saat ini; database dari versi sebelum koreksi Unit Kerja + Nama perlu menjalankan `database/migrations/001-unit-kerja-dan-nama.sql` sekali.
- Export hanya CSV; belum ada PDF.
- Diverifikasi di Chromium; Firefox/Safari dan hosting CentOS/AApanel nyata belum diuji.
- Front membutuhkan JavaScript modern (native `<dialog>`, ES modules, fetch, ResizeObserver).

## Dokumentasi

- [Design doc](docs/superpowers/specs/2026-12-15-undian-fakultas-unjani-design.md)
- [Rencana implementasi](docs/superpowers/plans/2026-12-15-undian-fakultas-unjani.md)
- [Laporan verifikasi](docs/verification.md)
- Lisensi font: `public/fonts/OFL-Inter.txt` dan `public/fonts/OFL-RussoOne.txt`
