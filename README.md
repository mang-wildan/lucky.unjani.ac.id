# Undian Kendaraan Dinas UNJANI

Aplikasi web seremonial undian kendaraan dinas Fakultas UNJANI. Admin mengisi **Nama** untuk peserta dari **11 Unit Kerja** yang terdaftar, menyiapkan **9 peserta aktif**, menetapkan diam-diam **2 penerima Mobil 2023**, dan 7 peserta aktif lainnya menerima Mobil 2026. Urutan A-Z dihitung server dari **nama fakultas/Unit Kerja** (Nama sebagai pembeda bila Unit Kerja sama). Layar depan berlatar putih menampilkan salah satu dari **12 varian panggung undian** (dipilih operator dari panel admin), panel giliran berisi nomor undian dan progres, modal hasil berisi **hadiah sebagai informasi utama (MOBIL + tahun)** dengan nama Unit Kerja kecil di bawahnya, dan ringkasan 9 pemenang berdasarkan Unit Kerja. Nama peserta tidak pernah tampil di layar depan.

## Fitur

- Login admin satu akun (password scrypt, sesi, CSRF, batas percobaan login).
- CRUD peserta dengan kolom **Unit Kerja** dan **Nama**, aktif/nonaktif, serta validasi tepat 9 peserta aktif yang semuanya bernama saat mulai.
- Pemilihan rahasia 2 penerima Mobil 2023 dari peserta aktif.
- Urutan undian A–Z berdasarkan **nama fakultas/Unit Kerja** dihitung server dan dibekukan saat acara dimulai.
- Panggung proyektor dengan **12 varian animasi** (kocok bola, papan split-flap, amplop, kartu, papan marmer, brankas, tirai, nota cetak, tipografi kinetik, domino, roda undian, dan roda undian lambat), tombol aksi sesuai varian, modal hasil, konfeti, dan ringkasan akhir.
- **Koreografi baru untuk tiga panggung:** Amplop Bersegel (saring, pilih, pecah segel, buka surat), Kartu Terpilih (9 kartu menumpuk, melebar, berayun, dikocok saling timpa lima lintasan dengan busur lambat, berterbangan ke segala arah, lalu satu kartu terpilih kembali ke tengah dan terbuka), dan Tipografi Kinetik (poster tiga kata, huruf menari, hasil tersusun). Semua dipicu tombol, tanpa loop baru di ketiga panggung.
- **Roda Undian satu layar penuh:** roda emas-hijau besar di tengah layar, rail status nyata, lampu marquee yang menyala saat berputar, wind-up lalu putaran yang melambat, penunjuk mengunci, sinar emas satu layar. Pusat roda dan kepala jarum memakai **logo UNJANI** dalam medali putih berbingkai emas, menggantikan bintang; jarum berayun dan memantul mengikuti kecepatan roda. Modal hasil menampilkan label **HADIAH 0X** sesuai segmen yang ditunjuk jarum; plakat di panggung Roda sudah dihapus. Idle tenang tanpa loop; panggung dihitung dari ruang aman layar dan diuji di 1920 sampai 390 px.
- **Efek suara untuk semua varian:** Web Audio API lokal tanpa file audio. Saat kartu hasil muncul, semua 12 varian memutar **fanfare meriah** (brass, lonceng, simbal, dan applaus sintetis, sekitar 2,7 detik, puncak 0,49 tanpa clipping). Roda, Roda Lambat, dan Kartu juga punya cue gerak: derak tik yang melambat, hentakan kunci, lonceng hasil, tap tumpukan, riffle, sapuan sebar, dan bunyi kartu terbuka. Tombol **Suara aktif / Suara mati** 44 px tampil di semua varian, menghormati preferensi tersimpan, dan tidak pernah berbunyi sebelum tombol ditekan.
- Panel **Tampilan Layar Depan** di admin untuk memilih satu dari 12 tampilan; layar depan mengikuti perubahan secara otomatis tanpa reload dan tanpa mereset acara. Tersedia juga **mode pratinjau aman** (`/?preview=<kunci>`) untuk mencoba animasi tanpa memanggil undian sungguhan.
- Backend sebagai satu-satunya penentu pemenang; spin berjalan dalam transaksi dengan row lock dan constraint unik.
- Monitor admin real-time sederhana, undo undian terakhir, reset acara, audit log, dan ekspor CSV.
- Tema latar putih dengan aksen hijau–emas UNJANI, logo resmi di atas latar putih, font self-hosted (Sora, DM Sans, IBM Plex Mono, Cormorant Garamond), responsif, fokus keyboard terlihat, dan `prefers-reduced-motion`.
- Lapisan motion baru: layar boot/loading, ornamen orbit SVG, transisi antarvarian, tombol dengan spinner/sheen, modal dengan animasi bertahap, serta motion ambien halus di tiap panggung. Semua memakai Web Animations API, Canvas 2D, CSS, dan SVG lokal; animasi panjang dilewati saat `prefers-reduced-motion`.
- Tidak memakai `localStorage`/`sessionStorage` sebagai database; tidak ada CDN runtime.

## 12 Varian Layar Depan

Tampilan dipilih operator dari panel admin di **Panggung Undian → Tampilan Layar Depan** (`/admin#tampilan`). Pilihan disimpan di server (`events.display_variant`) dan dapat diubah saat acara `draft`, `running`, atau `finished`; perubahan tidak mereset acara maupun hasil. Layar depan melakukan polling ringan dan berganti tampilan secara mulus di tempat (tanpa reload) dalam beberapa detik. Default adalah **01 Kocok Bola**.

Setiap kartu di admin memiliki tautan **Pratinjau** ke `/?preview=<kunci>` (misalnya `/?preview=roda`). Mode ini membuka panggung dengan data contoh dan tombol aksi untuk mencoba animasi **tanpa pernah memanggil `POST /api/spin`**, sehingga aman dipakai kapan saja, termasuk sebelum acara dimulai atau setelah selesai. Halaman pratinjau diberi label "Mode pratinjau" dan tidak menampilkan hasil acara sungguhan.

| # | Varian | Animasi |
|---|---|---|
| 01 | Kocok Bola | Drum kaca hijau, 9 bola gading menggelinding, satu bola emas jatuh ke nampan kuningan. |
| 02 | Papan Putar | Papan split-flap hijau tua; huruf berputar lalu mengunci Unit Kerja dan hadiah. |
| 03 | Amplop Bersegel | Sembilan amplop bersegel emas disaring dan dikipas; satu terpilih, segel lilinnya pecah, flap terbuka, lalu surat hasil terangkat dan terbuka. Font display Cormorant Garamond. |
| 04 | Kartu Terpilih | Sembilan kartu hijau mula-mula menumpuk rapat. Saat Tarik Kartu: kartu melebar menjadi formasi 9 kartu (busur lebar di layar besar, kisi 3x3 di layar sempit), berayun sesaat, lalu dikocok saling timpa dalam **lima lintasan** paket kiri-kanan dengan busur angkat, lalu berterbangan ke segala arah. Satu kartu terpilih kembali ke tengah, kartu lain berhenti di tepi dan memudar, lalu kartu pilihan terbuka dengan crest, nama Unit Kerja, hadiah, dan footer ornamen. Posisi dihitung dari ruang aman layar; di mobile panggung digulir ke tampilan sebelum animasi. **Durasi 8,7 + 1,3 detik = 10 detik**. Punggung kartu memakai ornamen foil SVG. |
| 05 | Papan Marmer | Papan pegas dengan 9 nampan kuningan; marmer emas meluncur dan meninggalkan jejak. |
| 06 | Brankas | Brankas bundar dengan tiga dial; dial berputar, pintu terbuka, plakat hasil muncul. |
| 07 | Tirai Seremoni | Tirai beludru hijau dalam panggung; tirai membuka ke kartu hasil. |
| 08 | Nota Undian | Printer nota lebar mencetak sertifikat, lalu menurunkan cap emas. |
| 09 | Tipografi Kinetik | Poster tiga kata UNDIAN, FAKULTAS, MOBIL; huruf-huruf menari dan berganti lapisan, lalu nama Unit Kerja tampil kata demi kata. |
| 10 | Domino | 9 domino hijau berjatuhan berantai; papan hasil berbingkai kuningan terbuka. |
| 11 | Roda Undian | Roda emas-hijau satu layar dengan segmen MOBIL bernomor hadiah (mengikuti sisa hadiah), rail "Sisa n hadiah", lampu marquee, pointer emas berlogo UNJANI yang bergerak, wind-up, tiga cincin, 26 percikan, dan sinar emas satu layar. Hasil tampil di modal kartu hadiah; idle tenang, tanpa loop. |
| 12 | Roda Undian Lambat | Roda yang sama dengan putaran panjang sekitar 35 detik dan 14-16 putaran; judul rail "RODA UNDIAN LAMBAT" dihapus sehingga rail hanya menampilkan "Sisa n hadiah" di kanan; jarum berlogo UNJANI bergerak dan mereda mengikuti kecepatan roda; makin melambat hingga berhenti di penunjuk; hasil tampil di modal kartu hadiah. Putaran berjalan sampai selesai tanpa tombol jeda; reduced motion melewati putaran panjang. Ikon varian memakai jam kecil sebagai penanda lambat. |

Semua varian memakai alur server yang sama: front masih menerima `nextUnit` di API meskipun panel tidak lagi menampilkan nama Unit Kerja giliran berikutnya; animasi berjalan lebih dulu, lalu front memanggil `POST /api/spin`; hadiah dan tahun baru diterima dari respons spin. Nama peserta tidak pernah dikirim ke layar depan. Kode varian tetap berada di front (`public/js/variants/`), sedangkan pilihan tampilan aktif disimpan server dan hanya dikirim ke publik sebagai kunci varian (`variant`).

Ikon 12 varian dan ornamen orbit adalah SVG vektor lokal tanpa font/gambar eksternal; lihat [lembar aset SVG 12 varian](docs/screenshots/ikon-varian-12.png). Lembar 11 ikon sebelumnya tetap disimpan sebagai arsip di [ikon-varian.png](docs/screenshots/ikon-varian.png).

### Koreografi Panggung Utama

- **Amplop Bersegel:** kipas amplop rapat ke tengah, terbuka lebar bergelombang dengan sapuan cahaya, lalu amplop terpilih terangkat. Saat dibuka, segel lilin hijau-nya pecah menjadi dua, flap membuka 3D, cahaya dan percikan keluar, surat naik sambil membuka lipatan, lalu crest, nama Unit Kerja, dan hadiah muncul bertahap.
- **Kartu Terpilih:** sembilan kartu dimulai sebagai tumpukan rapat di tengah. Saat Tarik Kartu: tumpukan mengencang, lalu kesembilan kartu melebar ke seluruh ruang aman (busur 9 kartu di layar lebar, kisi 3x3 di layar sempit), berhenti sesaat, dan berayun. Kartu lalu berkumpul, terbelah menjadi paket kiri-kanan, dan menyilang saling timpa dalam **lima lintasan riffle** dengan busur angkat di setiap lintasan. Setelah itu kesembilan kartu diledakkan radial ke segala arah sampai tepi ruang aman. Kartu pilihan kembali ke tengah pada ukuran penuh sementara delapan kartu lain berhenti di tepi dan memudar; cincin emas dan kilau menandai pilihan. Kartu pilihan membuka lipatan 3D 180 derajat dengan overshoot, lalu crest, nama Unit Kerja per kata, garis emas, hadiah, dan footer tersusun; tiga cincin, sinar fixed satu layar, dan 22 percikan mengiringi. Di mobile, panggung digulir ke tampilan sebelum animasi agar kartu tidak berlangsung di luar layar. Durasi 8,7 detik + 1,3 detik = 10 detik; Setiap kartu belakang memakai 30 keyframe dan kartu utama 31 keyframe (10 persilangan, 5 lintasan, busur, ayunan, sebar, pilih).
- **Tipografi Kinetik:** poster tiga kata menjadi kanvas kinetik. Huruf-huruf menyebar dan menyilang dalam gelombang, ticker emas-hijau melintas, cincin teks berputar, lalu hasil tersusun kata demi kata dengan garis emas dan hadiah yang muncul terakhir.
- **Roda Undian:** roda mengisi ruang aman layar (sekitar 844 px pada layar 1920), dengan rail "RODA UNDIAN" dan "SISA n HADIAH" dari state nyata. Saat Putar: roda mengencang ke belakang, lampu marquee mengejar, sinar emas satu layar menyala, lalu roda berputar 7–8 putaran dan melambat. Saat reveal: pointer mengunci dengan overshoot, hub berdenyut, tiga cincin dan 26 percikan keluar; roda berhenti, lalu modal kartu hadiah muncul dengan nama Unit Kerja, HADIAH, dan MOBIL + tahun. Plakat di panggung Roda sudah dihapus; tidak ada loop idle. Pusat roda dan kepala jarum memakai logo UNJANI dalam medali putih berbingkai emas, menggantikan bintang; jarum bergerak mengikuti kecepatan roda (berayun dan memantul saat cepat, mereda saat roda melambat). Modal menampilkan badge HADIAH 0X yang sama dengan segmen yang ditunjuk jarum. Durasi 3,6 detik + 1,4 detik, sehingga gerak total selesai di bawah 5 detik.
- **Roda Undian Lambat (varian 12):** memakai panggung Roda yang sama dengan durasi putar 35 detik (14-16 putaran). Kurva deselerasi yang sama membuat roda cepat di awal, lalu makin lambat, sangat lambat, dan berhenti di penunjuk; reveal 1,4 detik lalu modal hasil. Tidak ada tombol jeda; putaran berjalan sampai selesai. Selama berputar, teks status sibuk tidak ditampilkan (ruang status tetap disediakan agar panel tidak melompat). Reduced motion melewati putaran panjang. Modal menampilkan HADIAH 0X yang sama dengan segmen yang ditunjuk jarum. Rail Roda Lambat tidak lagi menampilkan judul "RODA UNDIAN LAMBAT"; hanya "Sisa n hadiah" di sisi kanan. Pengukuran: 35,17 detik putar + 1,4-1,8 detik reveal; jeda 3,4 detik menambah durasi total menjadi 40,4 detik.
- **Fanfare hasil untuk semua varian:** `showResult()` memutar cue `fanfare` tepat saat modal kartu hasil terbuka, untuk 12 varian dan mode pratinjau; konfeti yang sama tetap berjalan. Audio dirender offline untuk verifikasi: puncak 0,492, RMS 0,065, 2,7 detik, tanpa sampel clipping; cue lain 0,10-0,16 puncak. Saat suara dimatikan, fanfare tidak berbunyi dan tidak ada AudioContext yang dibuat.

Motif baru `public/img/motifs/seal-rosette.svg` dan `public/img/motifs/kartu-back.svg` dibuat khusus untuk panggung ini; panggung Roda memakai logo UNJANI di hub dan kepala jarum, tanpa aset baru (plakat lama yang memakai rosette sudah dihapus). Storyboard fase idle, aksi, dan hasil: [koreografi-tiga-varian.png](docs/screenshots/koreografi-tiga-varian.png); urutan lengkap Kartu Terpilih: [kartu-koreografi.png](docs/screenshots/kartu-koreografi.png); urutan lengkap Roda Undian: [roda-koreografi.png](docs/screenshots/roda-koreografi.png). Hasil akhir: [Amplop Bersegel](docs/screenshots/amplop-bersegel.png), [Kartu Terpilih](docs/screenshots/kartu-terpilih.png), [Tipografi Kinetik](docs/screenshots/tipografi-kinetik.png), [Roda Undian](docs/screenshots/roda-undian.png).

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
public/                   index.html, style.css, variants.css, JS front/admin, js/variants/, font, gambar/logo, favicon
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

   Untuk database yang dibuat sebelum fitur pilihan tampilan admin, terapkan juga migrasi kolom `display_variant`:

   ```powershell
   Get-Content -Raw database/migrations/002-display-variant.sql |
     & 'C:\xampp\mysql\bin\mysql.exe' -u root -D unjani_undian
   ```

   Migrasi 002 hanya menambah kolom dengan default `bola`; tidak mengubah peserta, prewinner, undian, maupun hasil. Database baru dari `npm run db:setup` sudah memuat kolom ini.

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
5. Buka layar depan di proyektor. Pilih tampilan di panel admin **Tampilan Layar Depan** lalu **Simpan Tampilan** (default 01 Kocok Bola). Gunakan **Pratinjau** pada kartu untuk mencoba animasi dengan aman. Layar depan akan berganti tampilan otomatis. Panel kanan menampilkan Unit Kerja yang giliran berikutnya menekan tombol (mis. "Undian ke-3 dari 9" di atas nama fakultas), jadi orangnya bisa langsung maju. Tekan tombol aksi varian (mis. **Kocok**, **Jalankan**, **Buka Amplop**, **Putar**). Setelah animasi selesai, modal menampilkan Unit Kerja dan hadiah. Nama peserta tidak ditampilkan di layar depan. Progres, panel giliran, dan sisa hadiah maju setelah modal ditutup.
6. Pantau hasil di panel **Monitor** admin. Panel ini memperbarui diri saat halaman admin terlihat.
7. Bila perlu, **Batalkan Undian Terakhir** atau **Reset Acara** (keduanya dengan konfirmasi).
8. **Ekspor CSV** mengunduh hasil yang sudah ada (kolom Unit Kerja dan Nama) dan tercatat di audit log.

Catatan perilaku:

- **Mulai** hanya bisa saat status `draft`, tepat 9 peserta aktif, semua peserta aktif memiliki Nama, 2 prewinner aktif, dan stok hadiah sesuai.
- **Undo** menghapus draw terakhir. Assignment tetap; event yang tadinya `finished` kembali `running`.
- **Reset** menghapus semua draw dan assignment, status kembali `draft`. Peserta, status aktif, pilihan prewinner, dan audit log dipertahankan.
- Setelah semua 9 undian selesai, layar depan menampilkan ringkasan 9 pemenang.
- Nama peserta tidak pernah dikirim ke layar depan. Unit Kerja giliran berikutnya masih dikirim sebagai `nextUnit` di API untuk kompatibilitas, tetapi panel layar depan tidak lagi menampilkannya sejak amendemen 28. Unit Kerja lain, urutan penuh, hadiah/tahun, prewinner, dan assignment tidak dikirim sebelum giliran spin-nya. Fitur ini dirancang untuk satu perangkat di satu acara; `nextUnit` di API masih memperlihatkan Unit Kerja pemenang ronde berikutnya lebih awal, jadi jangan dipakai di layar publik banyak penonton bila urutan harus rahasia.

## Test

```powershell
npm test
```

Hasil verifikasi terakhir: **35 tests, 35 pass, 0 fail** (termasuk 2 test baru untuk pilihan tampilan admin dan route/CSRF-nya).

Test memakai database tes dari `TEST_DB_NAME` (default `unjani_undian_test`) dan **menghapus serta membuat ulang tabel di database tes itu**. Helper menolak nama database yang tidak berakhiran `_test`. Jangan arahkan `TEST_DB_NAME` ke database acara/produksi. Bila database tes belum ada, helper mencoba membuatnya; bila user MySQL tidak punya hak membuat database, buat dulu secara manual.

Yang diperiksa antara lain:

- urutan A–Z berdasarkan nama fakultas/Unit Kerja (Nama sebagai pembeda bila Unit Kerja sama) dan pemetaan prewinner ke Mobil 2023;
- spin berurutan, ringkasan, undo, reset;
- dua spin bersamaan dari state yang sama hanya menghasilkan satu draw;
- start ditolak secara atomik bila konfigurasi tidak lengkap, termasuk peserta aktif yang belum memiliki Nama;
- payload API publik dan aset front (termasuk 13 modul di `public/js/variants/`, CSS, dan font) tidak membocorkan Nama peserta, hadiah/tahun, prewinner, atau daftar assignment; satu-satunya Unit Kerja yang dikirim sebelum spin adalah `nextUnit` (tidak lagi ditampilkan di panel);
- payload `GET /api/state` berisi `status`, `drawn`, `total`, `runId`, `variant`, dan `nextUnit`; detail varian dan opsi admin tidak dikirim ke publik;
- pilihan tampilan admin (`setDisplayVariant`) memvalidasi 11 opsi, tersimpan di DB, bertahan lintas start/spin/reset, dan tercatat di audit (`variant_set`);
- form admin `/admin/settings/variant` terlindungi CSRF, memvalidasi pilihan, dan menampilkan flash sukses/gagal;
- seluruh aset front (12 varian, 12 ikon varian, ornamen orbit, motif segel dan punggung kartu, font self-hosted, logo) tersaji dari origin sendiri; motif SVG diperiksa bebas elemen aktif dan referensi eksternal;
- login, cookie, CSRF, logout, route admin, monitor JSON, dan ekspor CSV;
- validasi Unit Kerja/Nama, hash scrypt, pembatasan login, waktu WIB, dan netralisasi formula CSV.

## Keamanan dan Privasi

- Semua query memakai prepared statement.
- Password admin di-hash dengan `scrypt` + salt; verifikasi memakai perbandingan waktu-konstan.
- Sesi admin memakai cookie `HttpOnly`, `SameSite=Lax`, aman saat HTTPS; sesi diregenerasi saat login.
- Semua form admin memiliki CSRF token. Endpoint spin publik hanya menerima JSON same-origin dan tidak mengaktifkan CORS.
- `helmet` mengatur CSP tanpa inline script/style, `frame-ancestors 'none'`, dan header keamanan lain.
- Nama peserta tidak pernah ada di HTML/JS/API publik. Hadiah/tahun, pemenang 2023, urutan penuh, dan assignment lain tidak pernah ada di HTML/JS/API publik sebelum hasilnya keluar. Unit Kerja giliran berikutnya (`nextUnit`) tetap dikirim sebelum spin di API meskipun panel tidak lagi menampilkannya; ini keputusan operator untuk acara satu perangkat.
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

   Untuk upgrade dari versi sebelum pilihan tampilan admin, terapkan juga
   `database/migrations/002-display-variant.sql` (aman dijalankan sekali; hanya
   menambah kolom `display_variant` dengan default `bola`).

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

Catatan: deploy produksi pertama sudah dijalankan pada 2026-12-16 ke server 72 untuk `https://lucky.unjani.ac.id`; lihat bagian **Deploy Produksi (server 72)** di bawah. Verifikasi lokal dilakukan di Windows + XAMPP MariaDB; detail pengujian ada di [docs/verification.md](docs/verification.md).

## Deploy Produksi (server 72)

Deploy produksi pertama dijalankan 2026-12-16 ke server 72. Aplikasi lain di server ini, termasuk `dev.screen.unjani.ac.id`, tidak diubah.

| Komponen | Nilai |
|---|---|
| URL | https://lucky.unjani.ac.id (A 103.145.101.72) |
| Server | CentOS Stream 10, aaPanel/BT nginx, SSH alias `server72` port 2211 |
| Direktori aplikasi | `/www/wwwroot/lucky.unjani.ac.id` (branch `master`) |
| Runtime | Node v24.24.0, npm 11.21.3 (`/www/server/nodejs/v24.24.0`) |
| Service | `undian-lucky.service` (systemd, user `www`, `127.0.0.1:3000`, enabled, restart otomatis) |
| Database | MariaDB 10.11.16, `unjani_undian`, user `undian_app` (hak hanya DB aplikasi) |
| Konfigurasi | `.env` produksi di direktori aplikasi, mode 600, owner `www`; tidak masuk repo |
| Nginx | `/www/server/panel/vhost/nginx/lucky.unjani.ac.id.conf`; HTTP 80 ke HTTPS; reverse proxy ke `127.0.0.1:3000`; HSTS dari Helmet |
| Pembatasan akses | Hanya IP UNJANI: `127.0.0.1`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `103.145.101.0/24`; selain itu `403 Forbidden`; `/.well-known/acme-challenge/` tetap terbuka untuk ACME |
| TLS | Let's Encrypt ECC via acme.sh (`/opt/acme.sh`, `/root/.acme.sh`); sertifikat di `/www/server/panel/vhost/cert/lucky.unjani.ac.id/`; auto-renew cron 03:15; berlaku sampai 16 Maret 2027 |
| Status awal | `draft`, `runId = 0`, 11 peserta seed, 9 hadiah, akun admin `admin`; belum ada undian |

Perintah operasional:

```bash
ssh server72
systemctl status undian-lucky
journalctl -u undian-lucky -f
curl -s http://127.0.0.1:3000/api/state

# Update dari GitHub
git -C /www/wwwroot/lucky.unjani.ac.id pull --ff-only origin master
cd /www/wwwroot/lucky.unjani.ac.id && npm ci --omit=dev
systemctl restart undian-lucky
```

Catatan operasional:

- Jalankan **satu proses** Node; sesi admin tersimpan di memori proses. Restart service membuat admin perlu login ulang; hasil acara tetap di MariaDB.
- Database baru dibuat dengan `npm run db:setup`. Untuk upgrade database yang sudah berisi data, terapkan migrasi di `database/migrations/` terlebih dahulu dan jangan jalankan seed ulang tanpa memeriksa.
- Sertifikat diperbarui otomatis oleh cron acme.sh; `--reloadcmd` me-reload nginx. Uji perpanjangan dengan `/opt/acme.sh/acme.sh --cron --home /root/.acme.sh`.
- Password admin awal diberikan terpisah saat serah terima; ganti dengan `ADMIN_PASSWORD='...' npm run admin:create -- admin` di direktori aplikasi.
- Log aplikasi ada di journald (`journalctl -u undian-lucky`), bukan file di dalam repo.
- Akses situs dibatasi pada jaringan UNJANI dengan allowlist Nginx yang sama seperti `dev.screen.unjani.ac.id` (localhost, RFC1918, dan `103.145.101.0/24`). Pengunjung dari luar jaringan tersebut mendapat `403 Forbidden`, termasuk ke `/admin` dan `/api/*`. Untuk menambah IP atau rentang lain, edit blok `allow`/`deny` di vhost lalu `nginx -t && nginx -s reload`. Pengguna di luar kampus perlu VPN atau jaringan UNJANI. Browser yang memakai proxy/VPN non-UNJANI harus mem-bypass domain ini atau mematikan proxy; egress proxy tidak diizinkan.
- Jalur `/.well-known/acme-challenge/` sengaja dibuka untuk semua IP agar Let's Encrypt tetap dapat memverifikasi perpanjangan sertifikat; jalur ini hanya menyajikan berkas challenge, bukan aplikasi.
- Isi `.env`, password database, dan `SESSION_SECRET` tidak dicatat di repo atau dokumen.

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
- **Fakultas untuk urutan, Unit Kerja untuk hasil:** urutan A–Z dihitung dari **nama fakultas/Unit Kerja**; bila ada dua peserta dalam Unit Kerja yang sama, dipakai Nama A–Z sebagai pembeda. Modal hasil dan ringkasan publik menampilkan Unit Kerja + hadiah tanpa Nama; panel admin tetap menampilkan Nama untuk pengelolaan, dan CSV memuat Unit Kerja + Nama.
- **Rahasia di server:** prewinner hanya disimpan di DB dan hanya tampil di admin. Front tidak menerima Nama, peta tahun, prewinner, urutan penuh, atau hadiah sebelum hasilnya keluar; hanya `nextUnit` di API (tidak ditampilkan di panel sejak amendemen 28). Ini disengaja untuk acara satu perangkat dan `nextUnit` masih memperlihatkan Unit Kerja pemenang ronde berikutnya lebih awal.
- **Urutan A–Z berdasarkan nama fakultas:** `startEvent()` dan pratinjau urutan admin memakai `ORDER BY unit, name` (sebelumnya `ORDER BY name, unit`), sehingga giliran mengikuti nama Unit Kerja/fakultas A–Z; Nama hanya pembeda bila Unit Kerja sama. Contoh urutan baru dengan 9 peserta aktif: Ekonomi dan Bisnis (Kartika Sari), Farmasi (Hana Pertiwi), Ilmu dan Teknologi Kesehatan (Fitri Handayani), Ilmu Sosial dan Ilmu Politik (Eko Prasetyo), Kedokteran (Budi Santoso), Kedokteran Gigi (Dewi Anggraini), Sains dan Informatika (Gilang Ramadhan), Teknik (Indra Wijaya), Teknologi Manufaktur (Joko Susilo). Prewinner Mobil 2023 mengikuti posisi barunya (Ekonomi dan Bisnis serta Kedokteran). Urutan tetap dibekukan di `assignments` saat acara dimulai; acara yang sudah berjalan tidak diurutkan ulang dan aturan baru berlaku saat acara dimulai dari status draft. Detail di laporan verifikasi bagian 29.
- **Urutan A–Z dibekukan saat mulai:** `assignments` menyimpan snapshot giliran dan hadiah; setelah itu konfigurasi dikunci.
- **Spin setelah animasi:** panggung beranimasi dulu tanpa mengetahui pemenang, lalu front memanggil backend. Ini menghindari pemenang yang sudah tersimpan tetapi belum ditampilkan dan membuat refresh di tengah animasi aman.
- **12 varian di front, pilihan tampilan di server:** setiap varian adalah modul mandiri di `public/js/variants/` dengan kontrak `setState`, `anticipate`, `reveal`, `reset`, dan `refresh`. Operator memilih tampilan di panel admin; pilihan disimpan di `events.display_variant`, dan `GET /api/state` hanya mengirim kunci `variant` ke publik. Layar depan mengganti modul secara dinamis lewat polling tanpa reload. Mode `?preview=` adalah jalur aman terpisah yang tidak pernah memanggil `POST /api/spin`. Hasil akhir tetap memakai modal dan ringkasan yang sama agar aksesibilitas dan alur operator konsisten.
- **Koreografi sebagai pertunjukan:** empat panggung utama dirancang dengan prinsip motion Jhey Tompkins (eksperimen CSS/WAAPI) dan Jakub Krehel (polish produksi), dengan frequency gate Emil Kowalski: tiap undian jarang dan disengaja, jadi koreografi boleh ekspresif (2,6–3,6 detik antisipasi, 1,3–1,9 detik reveal), kecuali **Roda Undian Lambat** (35 detik) dan **Kartu Terpilih** (10 detik) yang sengaja panjang dan berjalan sampai selesai tanpa tombol jeda. Tidak ada loop idle di halaman utama; semua gerak dipicu tombol dan berhenti di keadaan hasil. Hanya `transform`, `opacity`, `filter` ringan, dan `clip-path` yang dianimasikan; `prefers-reduced-motion` melewati seluruh koreografi panjang dan mematikan transisi CSS di layar depan.
- **Kartu satu layar, tidak terpotong:** panggung Kartu memakai `overflow: visible` dan menghitung posisi serta skala setiap kartu dari ruang aman di layar (di bawah header, di atas footer/panel, dan di kiri-kanan panel). Sembilan kartu dijamin utuh di dalam viewport pada 1920, 1440, 1280, 1024, 768, 390, 360, dan 320 px; sinar emas berada di lapisan `fixed` satu layar penuh sehingga tidak menambah scroll. Busur lebar dipakai saat ruang aman minimal 780 px; di bawah itu kartu melebar sebagai kisi 3x3 agar kesembilan kartu tetap terbaca. Di mobile, tombol berada di bawah panggung, jadi sebelum animasi dimulai panggung digulir ke tampilan (atas 16 px) agar koreografi tidak berlangsung di luar layar; reduced motion tetap menampilkan kartu terbuka di tengah. Saat resize di keadaan hasil, posisi kartu dihitung ulang.
- **Kartu: tumpuk, melebar, kocok, terbang, pilih, buka:** urutan mengikuti cara orang mengocok kartu: tumpukan rapat di awal, melebar untuk memperlihatkan 9 kartu, ayunan sesaat, **lima lintasan kocok** saling timpa dengan busur angkat (10 persilangan, 30 keyframe per kartu belakang dan 31 untuk kartu utama), lemparan radial ke segala arah, lalu satu kartu kembali ke tengah dan membuka 180 derajat. Kartu pilihan selalu berada di tengah pada ukuran penuh; kartu lain memudar ke tepi; total 8,7 + 1,3 = 10 detik. Reduced motion melewati koreografi panjang. Di mobile panggung digulir ke tampilan sebelum mulai agar kartu tidak beranimasi di luar layar.
- **Panel ringkas nomor giliran:** blok besar `UNDIAN KE- / 1 / DARI 9` diganti satu baris kecil `Undian ke-1 dari 9`; tepat di bawahnya tidak lagi tampil nama Unit Kerja giliran berikutnya. Nomor dan titik progres sejajar: "Undian ke-3 dari 9" saat dua titik selesai dan titik ketiga aktif. Saat tombol ditekan, nomor giliran tetap tampil selama animasi; setelah modal ditutup, panel maju ke nomor berikutnya. Hanya nomor undian, titik progres, dan status yang tampil; Nama peserta, Unit Kerja giliran berikutnya, hadiah, dan tahun tidak ditampilkan di panel. Preferensi suara disimpan di `localStorage`; guard 22. Detail di laporan verifikasi bagian 18 dan 28.
- **Nama giliran berikutnya dihapus dari panel:** atas permintaan operator, elemen `<p class="round-faculty" id="roundFaculty">` dihapus dari `public/index.html`; `roundFaculty`, penulisan teks `nextUnit` di panel, dan aturan CSS `.round-faculty` dihapus dari `front.js`/`style.css`. Backend tetap menghitung dan mengirim `nextUnit` di API (`/api/state`, `/api/spin`) untuk kompatibilitas, tetapi front tidak merendernya di panel giliran; nama fakultas tetap tampil di modal hasil kecil di bawah hadiah. Guard 22. Detail di laporan verifikasi bagian 28.
- **Roda satu layar penuh dengan antislop:** Roda dihitung dari ruang aman yang sama (header, panel, footer), memakai `overflow: visible` dan clip `.front-main` sementara agar efek dekoratif tidak menambah scroll. Roda menjadi satu titik fokus; rail hanya menampilkan state nyata ("Sisa n hadiah"); nomor "HADIAH 01.." mengikuti jumlah segmen nyata; tidak ada angka, aset, atau testimoni karangan. Loop idle Roda dihapus, dan loop ambien global di halaman Roda dimatikan saat panggung aktif. Kontras teks Roda dihitung: label roda terendah 5,19:1, rail 6,51:1, plakat 6,08–14,61:1. Semua target sentuh tetap memakai kontrol native yang sudah ada.
- **Plakat panggung Roda dihapus:** atas permintaan operator, `<div class="roda-plaque">` beserta crest, kicker, unit, rule, dan prize dihapus dari `roda.js`; animasi reveal untuk plakat/crest/kicker/unit/rule/prize, `clearPlaque()`, serta impor `setMaskedWords` dan `rosetteBadge` dihapus. Panggung Roda kini berhenti di roda + pointer + hub + cincin + percikan + sinar, lalu modal kartu hadiah muncul dengan HADIAH, fakultas, dan MOBIL + tahun. `resultLabel()` dan HADIAH yang mengikuti jarum tetap; teks status "Penunjuk mengunci hasil…" tetap singkat. Guard 22. Detail di laporan verifikasi bagian 30.
- **Judul rail Roda Lambat dihapus:** atas permintaan operator, `roda.js` tidak lagi membuat `.roda-rail-title` untuk varian lambat; rail memakai kelas `roda-rail--meta-only` dengan `justify-content: flex-end`, sehingga hanya "Sisa n hadiah" yang tampil di kanan. Roda cepat tetap menampilkan "RODA UNDIAN" di kiri. Nama varian "Roda Undian Lambat" tetap ada di admin dan judul tab; tidak ada teks itu di panggung. Guard 22. Detail di laporan verifikasi bagian 31.
- **Halaman utama diaudit dengan antislop:** loop idle global dan loop ambien semua varian dihapus, termasuk orbit, dot status, dot progres, glint/glow varian, dan aura modal; yang tersisa hanya animasi masuk sekali, spinner saat sibuk, dan koreografi yang dipicu tombol. Status acara di header kemudian dihapus seluruhnya (lihat bagian 15). Label kecil dinaikkan ke 11–13 px; tombol utama punya batas emas gelap; penanda progres aktif punya border emas; skip link ditambahkan; Escape menutup modal hasil dan mengembalikan fokus ke tombol undian; ringkasan pemenang menjadi daftar datar tanpa garis dekoratif atau bayangan di setiap kartu; label ringkasan dan modal memakai huruf biasa, bukan kapital semua. Detail temuan dan gate ada di [laporan verifikasi](docs/verification.md) bagian 12.
- **Footer bersih:** blok status tampilan di footer layar depan dihapus seluruhnya (ikon varian, label "Tampilan aktif", nama varian, tag "Pratinjau", tautan "Kembali ke tampilan acara"). Footer kini hanya satu baris "© Universitas Jenderal Achmad Yani" yang terpusat di semua lebar. Mode pratinjau tetap dikenali dari status "Mode pratinjau: ..." di panel dan eyebrow modal "Pratinjau tampilan"; pilihan tampilan tetap dikelola di admin. Guard 8. Detail di laporan verifikasi bagian 14.
- **Header bersih:** blok status acara di kanan header (titik status dan teks "Acara berlangsung", "Belum dimulai", "Acara selesai", atau "Mode pratinjau") dihapus. Header kini hanya brand; status undian tetap di panel kontrol, mode pratinjau di status panel dan modal, dan state selesai di ringkasan. Guard 9. Detail di laporan verifikasi bagian 15.
- **Identitas kendaraan dinas:** nama aplikasi menjadi **"Undian Kendaraan Dinas UNJANI"** di judul, header, boot, varian, admin, login, dan log server; eyebrow header dan login menjadi **"SEREMONI UNDIAN"** (kata "Hadiah" dihapus). Teks merek di dalam varian (Kartu, Marmer, Nota, Tipografi, Domino) ikut diperbarui. Logo header, login, dan admin tampil tanpa card dengan `mix-blend-mode: multiply`; footer memakai "© Universitas Jenderal Achmad Yani". Guard 22. Detail di laporan verifikasi bagian 16 dan 24.
- **Logo UNJANI di result card dan pusat Roda:** medali bintang di modal hasil memakai logo UNJANI (`/img/logo-unjani.png`); pusat Roda dan Roda Lambat kini juga memakai logo UNJANI dalam medali putih berbingkai emas, menggantikan bintang SVG. Ukuran logo hub 88% dari medali (116 px pada layar 1920, 48 px pada 390); animasi pop hanya geser dan skala, tanpa memutar crest institusi. Guard 22. Detail di laporan verifikasi bagian 19 dan 24.
- **Jarum Roda berlogo UNJANI dan bergerak realistis:** bintang di kepala penunjuk diganti logo UNJANI (`/img/logo-unjani.png`) dalam medali putih berbingkai emas; bintang di pusat roda sudah diganti sebelumnya. Selama putaran, `frame()` di `roda.js` menggerakkan jarum dengan transform inline (pivot atas, `transform-origin: 50% 8%`): ayunan sudut, angkatan vertikal kecil, dan kemiringan searah laju roda; amplitudo dan frekuensi mengikuti kecepatan roda lalu mereda saat roda melambat. Animasi WAAPI satu kali di awal putaran yang sebelumnya menahan jarum dihapus; CSS buzz diganti `animation: none` saat `.is-spinning`, lalu pop reveal tetap berjalan. Diukur: Roda cepat 10 transform berbeda dalam 0,9 detik (tilt -1,14° sampai +11,02°); Roda Lambat tetap bergerak di 1,5 dtk (-2,23°..8,22°), 6 dtk (0,07°..8,63°), 12 dtk (-2,89°..5,00°), 20 dtk (-1,53°..3,42°), dan 30 dtk (0,95°..3,48°); mobile 390: 8 transform berbeda, tilt 6,88°..10,86°, tanpa overflow. Reduced motion mematikan animasi dan membekukan jarum. Guard 22. Detail di laporan verifikasi bagian 27.
- **HADIAH 0X di kartu hasil:** modal hasil menampilkan badge hijau-emas `HADIAH 0X` di atas nama hadiah. Pada Roda dan Roda Lambat angkanya mengikuti segmen yang ditunjuk jarum (contoh HADIAH 04; pada 8 segmen tersisa bisa HADIAH 04); pada varian lain angkanya mengikuti nomor undian (undian ke-1 = HADIAH 01). Badge masuk `aria-describedby` dan tampil di desktop maupun 320 px. Guard 22. Detail di laporan verifikasi bagian 24.
- **Modal hasil: MOBIL + tahun sebagai informasi utama:** urutan modal kini logo, eyebrow, SELAMAT!, HADIAH 0X, blok hadiah besar, nama Unit Kerja kecil, tombol. "Mobil" 73,6 px bold 700 di 1920 (42,9 px di 390; 35,2 px di 320) dan tahun bold 800 dalam sorotan emas `#F5C518` (48 px di 1920; 27,3 px di 390; 23,2 px di 320). Nama fakultas di bawah hadiah, kecil dan muted (17,9 px di 1920; 15,6 px di 390; 15,2 px di 320, weight 600). Tahun tidak di-hardcode di front; dipecah dari label hadiah saat runtime. Guard 22. Detail di laporan verifikasi bagian 26.
- **Kartu 10 detik + Roda Lambat + fanfare semua varian:** Kartu Terpilih kini memakai 10 lintasan setengah-busur (5 lintasan kocok), ayunan, dan tempo lebih lambat sehingga total klik ke modal sekitar 10 detik (8,7 detik kocok + 1,3 detik buka kartu), . Roda Undian Lambat tetap 35 detik. Tombol Jeda animasi dihapus dari kedua varian panjang sesuai permintaan operator. Fanfare hasil berbasis brass, lonceng, simbal, dan applaus sintetis diputar untuk semua varian saat modal kartu hasil muncul, dan tombol suara tampil di semua varian. Guard 22. Detail di laporan verifikasi bagian 22, 23, dan 24.
- **Tanpa tombol Jeda untuk gerak panjang:** atas permintaan operator, tombol Jeda animasi dihapus dari Roda Undian Lambat dan Kartu Terpilih; teks status sibuk Roda Lambat ("Roda berputar lambat dan makin melambat…") juga dihapus sehingga panel tenang selama putaran 35 detik. Ruang status tetap disediakan agar panel tidak melompat. Reduced motion tetap melewati koreografi panjang, suara tidak autoplay, dan fanfare tetap. Guard 22. Detail di laporan verifikasi bagian 25.
- **Aman untuk halaman yang sudah terbuka:** modul koreografi baru memeriksa penanda `--choreo-version` di CSS. Bila halaman lama masih memegang CSS lama, halaman memuat ulang otomatis saat varian baru dipilih sehingga tidak ada campuran CSS lama dengan JS baru.
- **Dua lapis anti-double-spin:** `runId` + `expectedDrawn` menolak layar basi; row lock event dan unique constraint melindungi integritas di DB.
- **Latar putih, aksen hijau–emas, logo resmi:** logo yang diberikan pengguna dipakai di layar depan, login admin, topbar admin, dan favicon; tombol utama emas dengan teks hijau gelap agar kontras tinggi; font self-hosted dan tidak ada ketergantungan CDN saat acara.
- **Ponytail:** sesi dan throttle login di memori proses, polling alih-alih WebSocket, satu event, dan stok hadiah tetap. Ceiling ini disadari dan dicatat di kode/dokumen.

## Limitasi

- Layar depan tidak memakai PIN sesuai brief "publik". Siapa pun yang mengetahui URL dapat menekan SPIN selama acara berjalan. Bila perlu, tambahkan kunci layar sebelum dipakai di domain publik. `nextUnit` di `/api/state` masih memperlihatkan Unit Kerja giliran berikutnya sebelum spin meski panel sudah tidak menampilkannya; fitur ini untuk acara satu perangkat. Jika layar depan dipakai di domain publik dengan banyak penonton dan urutan harus rahasia, pertimbangkan membatasi akses API atau memindahkan panggilan ke layar operator.
- Satu akun admin; belum ada UI multi-admin/peran.
- Satu event; reset menghapus hasil. Riwayat audit tidak dihapus.
- Stok hadiah tetap dari seed; tidak dapat diubah dari UI. Start menolak bila stok tidak sesuai 7 Mobil 2026 + 2 Mobil 2023.
- Sesi dan throttle login disimpan di memori satu proses. Restart Node membuat admin harus login ulang; hasil acara tetap di MySQL.
- Belum ada migrations framework otomatis. Instalasi baru memakai schema saat ini; database lama perlu menjalankan `database/migrations/001-unit-kerja-dan-nama.sql` dan/atau `database/migrations/002-display-variant.sql` sekali sesuai versi asalnya.
- Export hanya CSV; belum ada PDF.
- Diverifikasi di Chromium; Firefox/Safari belum diuji. Deploy produksi CentOS Stream 10 + aaPanel + Nginx + MariaDB sudah dijalankan di server 72 untuk `lucky.unjani.ac.id` (lihat bagian Deploy Produksi).
- Front membutuhkan JavaScript modern (native `<dialog>`, ES modules, fetch, ResizeObserver).
- Varian dipilih lewat panel admin dan disimpan di server; tidak ada pemilih tampilan di footer layar publik. Mode `?preview=` hanya untuk pratinjau aman dan tidak mengubah acara. Semua modul memakai Web Animations API, Canvas 2D, CSS, dan SVG lokal; pengujian visual 12 varian dilakukan di Chromium.

## Dokumentasi

- [Design doc](docs/superpowers/specs/2026-12-15-undian-fakultas-unjani-design.md)
- [Rencana implementasi](docs/superpowers/plans/2026-12-15-undian-fakultas-unjani.md)
- [Laporan verifikasi](docs/verification.md)
- [Pratinjau 12 varian](docs/screenshots/12-varian.png)
- [Halaman utama desktop](docs/screenshots/halaman-utama-desktop.png) · [Halaman utama mobile](docs/screenshots/halaman-utama-mobile.png)
- [Storyboard koreografi tiga panggung](docs/screenshots/koreografi-tiga-varian.png)
- [Koreografi Kartu Terpilih: tumpuk, melebar, kocok saling timpa, berterbangan, satu kartu terbuka](docs/screenshots/kartu-koreografi.png)
- [Koreografi Roda Undian (arsip: plakat lama sudah dihapus)](docs/screenshots/roda-koreografi.png) · [Roda saat reveal tanpa plakat](docs/screenshots/roda-reveal-tanpa-plakat.png) · [Modal setelah reveal tanpa plakat](docs/screenshots/modal-tanpa-plakat.png)
- [Panel Tampilan Layar Depan di admin](docs/screenshots/admin-tampilan.png)
- [Lembar aset ikon SVG 12 varian](docs/screenshots/ikon-varian-12.png) · [Lembar aset ikon dan ornamen orbit (arsip 11 varian)](docs/screenshots/ikon-varian.png)
- [Amplop Bersegel](docs/screenshots/amplop-bersegel.png) · [Kartu Terpilih](docs/screenshots/kartu-terpilih.png) · [Tipografi Kinetik](docs/screenshots/tipografi-kinetik.png)
- [Panel giliran tanpa nama fakultas: hanya nomor undian, progres, tombol, dan sisa hadiah](docs/screenshots/panel-tanpa-fakultas.png)
- [Roda Undian dengan logo UNJANI di pusat roda dan kepala jarum](docs/screenshots/roda-undian.png) · [Jarum Roda berlogo UNJANI](docs/screenshots/jarum-roda-logo.png) · [Gerakan jarum: diam, cepat, lambat 1,5 / 12 / 30 detik](docs/screenshots/jarum-roda-gerak.png) · [Roda Undian Lambat: berputar tanpa tombol Jeda](docs/screenshots/roda-lambat-spinning.png) · [Roda Undian Lambat mobile: berputar](docs/screenshots/roda-lambat-mobile-spinning.png)
- [Modal hasil: MOBIL + tahun besar sebagai informasi utama, fakultas kecil di bawah](docs/screenshots/modal-hasil-desktop.png) · [Modal hasil mobile](docs/screenshots/modal-hasil-mobile.png) · [Modal hasil 320 px](docs/screenshots/modal-hasil-320.png)
- [Kartu Terpilih 10 detik: saat mengocok tanpa tombol Jeda](docs/screenshots/kartu-10-spinning.png) · [Kartu 10 detik mobile: saat mengocok](docs/screenshots/kartu-10-mobile-spinning.png) · [Modal hasil Kartu 10 detik](docs/screenshots/kartu-10-modal.png)
- [Panel Tampilan Layar Depan dengan 12 varian](docs/screenshots/admin-12-varian.png) · [Login admin kendaraan dinas](docs/screenshots/login-kendaraan-dinas.png) · [Dashboard admin kendaraan dinas](docs/screenshots/admin-kendaraan-dinas.png)
- Lisensi font: `public/fonts/OFL-Inter.txt`, `public/fonts/OFL-RussoOne.txt`, `public/fonts/OFL-Sora.txt`, `public/fonts/OFL-DMSans.txt`, `public/fonts/OFL-IBMPlexMono.txt`, dan `public/fonts/OFL-CormorantGaramond.txt`
