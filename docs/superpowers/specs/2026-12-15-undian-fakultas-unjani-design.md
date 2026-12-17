# Design Doc — Undian Fakultas UNJANI

- Tanggal: 2026-12-15
- Status: **Disetujui 2026-12-15** (front tanpa PIN) — diimplementasikan dan diverifikasi; amendemen **Unit Kerja + Nama** dan logo resmi (2026-12-15), lalu **latar putih + hasil publik tanpa Nama** (2026-12-16), lalu **10 varian layar depan** (2026-12-16), lalu **11 varian + pilihan tampilan admin + mode pratinjau + lapisan motion** (2026-12-16), lalu **koreografi baru Amplop, Kartu, Tipografi + motif SVG** (2026-12-16), lalu **Kartu Terpilih versi mewah: kocok, sebar, berhenti saat hadiah** (2026-12-16), lalu **Kartu satu layar penuh tanpa kartu terpotong** (2026-12-16), lalu **Roda Undian satu layar penuh dengan UI/UX antislop** (2026-12-16)
- Stack: Node.js + Express + MySQL
- Target deploy: CentOS + AApanel

## 1. Ringkasan

Aplikasi web untuk acara undian hadiah fakultas UNJANI. Admin mengisi kolom **Nama** untuk peserta dari daftar **Unit Kerja**, menentukan peserta yang ikut, lalu secara rahasia menetapkan **2 peserta** sebagai penerima **Mobil 2023**. Tujuh peserta aktif lainnya menerima **Mobil 2026**. Urutan undian adalah alfabetis **Nama** A–Z yang dihitung server; Unit Kerja dipakai sebagai pembeda bila Nama sama. Halaman depan berlatar putih menampilkan salah satu dari **11 varian panggung undian** yang dipilih dari panel admin (default 01 Kocok Bola), progres tanpa nama, modal Unit Kerja + hadiah setelah spin, dan ringkasan Unit Kerja + hadiah setelah semua undian selesai.

### Keputusan pengguna

| Hal | Keputusan |
|---|---|
| Hadiah | **7 × Mobil 2026 + 2 × Mobil 2023 = 9 hadiah** |
| Peserta saat acara | **9 peserta aktif** |
| Stack | **Node/Express + MySQL** |
| Admin | **Satu akun admin** |
| Export | **CSV disertakan** |
| Hosting | **CentOS AApanel** |

### Konsekuensi penting dari keputusan di atas

Seed tetap berisi **11 Unit Kerja** agar semua data tersedia, tetapi acara memakai **9 peserta aktif** yang masing-masing sudah memiliki Nama. Dua Unit Kerja yang tidak ikut cukup dinonaktifkan, bukan dihapus, sehingga masih bisa dipilih kembali sebelum acara dimulai. Kolom Nama pada seed sengaja kosong dan diisi admin sebelum acara dimulai.

Angka "11" pada brief awal (progres dan ringkasan 11 pemenang) berubah menjadi **9**: "Undian ke-N dari 9", 9 titik progres, 9 pemenang, dan ringkasan 9 pemenang. Ini mengikuti komposisi hadiah 7 + 2 yang dipilih pengguna.

## 2. Tujuan, Non-tujuan, dan Anti-tujuan

### Tujuan

- Hasil undian ditentukan **server** dari data MySQL. Browser tidak pernah menjadi sumber keputusan pemenang.
- Urutan A–Z **berdasarkan Nama** dihitung server dan dibekukan saat acara dimulai.
- Dua penerima Mobil 2023 ditetapkan admin dan tidak bocor ke halaman/API publik sebelum giliran spin-nya.
- Satu peserta mendapat tepat satu hadiah; tidak ada peserta atau unit hadiah yang dobel.
- Saat spin berlangsung, tampilan meyakinkan sebagai undian acak: roda berputar, berhenti, lalu hasil muncul. Semua segmen berlabel "MOBIL", sehingga posisi roda tidak membocorkan tahun.
- Admin dapat mengelola peserta (Unit Kerja + Nama), memilih 2 penerima Mobil 2023, melihat urutan A–Z berdasarkan Nama, memulai/mengatur ulang acara, memantau hasil, membaca audit log, dan mengekspor CSV.
- Aplikasi berjalan lintas perangkat: admin di laptop, layar depan di proyektor, keduanya membaca state yang sama dari server.
- Pengalaman depan layak untuk proyektor: jelas dibaca dari jauh, responsif, dan menghormati `prefers-reduced-motion`.

### Non-tujuan

- Multi-admin dengan peran; hanya satu akun admin yang dibuat lewat CLI.
- Multi-event atau riwayat beberapa acara sekaligus.
- Mengubah jumlah/jenis hadiah dari UI admin; stok hadiah berasal dari seed.
- Pendaftaran peserta mandiri atau aplikasi mobile native.
- Bukti publik bahwa undian "adil" secara matematis/kriptografis.

### Anti-tujuan

- Mengirim daftar peserta, urutan A–Z, pemenang 2023, atau assignment ke front sebelum spin.
- Menentukan pemenang dengan `Math.random()` di browser atau menyimpan data di `localStorage`.
- Mengizinkan edit peserta/pemenang setelah acara berjalan.
- Menganggap validasi client sebagai pengaman; semua validasi penting diulang di server.
- Menahan transaksi database selama animasi 4–5 detik.

## 3. Pendekatan yang Dipertimbangkan

| Opsi | Ringkasan | Trade-off | Status |
|---|---|---|---|
| A | PHP native + MySQL, front vanilla JS | Paling ringan untuk XAMPP/shared hosting, tetapi bukan pilihan pengguna | Tidak dipilih |
| B | Laravel + Blade + MySQL | Struktur/auth matang, tetapi butuh Composer, migrasi, dan build aset; terlalu berat untuk dua halaman | Tidak dipilih |
| C | Node/Express + MySQL, admin dirender server, front statis + vanilla JS | Satu proses Node di AApanel, tanpa build step frontend, aman untuk logika server-side | **Dipilih pengguna** |

Dalam opsi C, admin dibuat sebagai halaman HTML yang dirender server (EJS) dan mengirim form biasa. Front adalah halaman HTML/CSS/JS statis yang memanggil API JSON. Tidak ada SPA atau bundler karena interaksi front hanya roda, tombol spin, modal, konfeti, dan ringkasan.

## 4. Arsitektur

```
Browser admin (laptop) ──┐
                         ├── HTTPS ── Nginx (AApanel) ── Node/Express (127.0.0.1:PORT) ── MySQL
Browser layar (proyektor)┘
```

- Satu aplikasi Express melayani:
  - halaman publik (`/`) dan aset statis,
  - API publik (`/api/state`, `/api/spin`, `/api/summary`),
  - halaman admin (`/admin/...`) dan form-nya.
- Express berjalan sebagai satu proses Node di belakang reverse proxy Nginx AApanel. HTTPS ditangani Nginx; aplikasi mengaktifkan `trust proxy` agar cookie aman dan IP klien terbaca.
- MySQL adalah satu-satunya sumber data. Tidak ada penyimpanan data di browser.
- Bahasa/locale: UI berbahasa Indonesia, waktu ditampilkan WIB, urutan nama memakai aturan kolasi case-insensitive MySQL.
- Tidak ada CDN runtime. Font dan aset disajikan sendiri agar layar tetap utuh bila internet venue terbatas.

### Dependensi yang direncanakan

- Runtime: Node.js 20 LTS atau lebih baru (mesin lokal: Node 25, MariaDB 10.4).
- Paket: `express`, `ejs`, `mysql2`, `express-session`, `helmet`, `dotenv`.
- Password admin di-hash memakai `crypto.scrypt` bawaan Node, bukan library tambahan.
- Database: MySQL 8 atau MariaDB 10.4+ yang kompatibel; engine InnoDB; charset `utf8mb4`, kolasi `utf8mb4_unicode_ci`.
- Front: HTML, CSS, dan JavaScript tanpa framework/build step. Konfeti memakai canvas kecil buatan sendiri.

### Struktur file yang direncanakan

```
server.js
src/db.js              koneksi, transaksi, query
src/draw.js            logika event, assignment, spin, undo, reset
src/auth.js            password, sesi, CSRF, middleware admin
src/validate.js        validasi input bersama
routes/public.js       API publik
routes/admin.js        halaman + form admin
views/                 EJS: login, dashboard admin
public/front.html      shell layar depan (tanpa nama peserta)
public/css/            stylesheet
public/js/             front.js, admin.js, confetti.js
public/fonts/          Russo One, Inter (self-hosted)
database/schema.sql
database/seed.sql
scripts/create-admin.js
scripts/setup-db.js
tests/draw.test.js
.env.example
README.md
```

Nama file akhir boleh sedikit berbeda selama batas tanggung jawab dan perilakunya sama.

## 5. Model Data

Semua tabel wajib memakai prepared statement di kode aplikasi. Constraint unik dan foreign key tetap menjadi penjaga terakhir integritas data.

### `admins`

- `id`, `username` (unik), `password_hash`, `created_at`.
- Hanya satu akun yang dibuat lewat CLI. Tidak ada halaman registrasi.

### `participants`

- `id`, `unit` (Unit Kerja, unik secara case-insensitive), `name` (Nama, boleh kosong saat draft), `active` (boolean), `created_at`, `updated_at`.
- Seed: 11 Unit Kerja berikut, semuanya aktif (urutan seed tidak penting; urutan undian selalu dihitung ulang). Kolom Nama awalnya kosong:
  1. Fakultas Hukum
  2. Fakultas Kedokteran
  3. Fakultas Psikologi
  4. Fakultas Kedokteran Gigi
  5. Fakultas Ilmu Sosial dan Ilmu Politik
  6. Fakultas Ilmu dan Teknologi Kesehatan
  7. Fakultas Sains dan Informatika
  8. Fakultas Farmasi
  9. Fakultas Teknik
  10. Fakultas Teknologi Manufaktur
  11. Fakultas Ekonomi dan Bisnis
- `active = 0` berarti tidak ikut diundi; data tetap tersimpan.
- **Unit Kerja** adalah fakultas/unit; **Nama** adalah nama peserta yang diundi dan ditampilkan. Admin mengisi Nama lewat panel peserta.
- Saat mulai, semua peserta aktif wajib memiliki Nama yang tidak kosong. Nama boleh kosong selama acara masih draft agar admin dapat mengisi bertahap.
- Urutan A–Z **berdasarkan Nama** tidak disimpan di tabel ini. Bila ada Nama yang sama, Unit Kerja menjadi pembeda urutan. Nama/Unit Kerja bisa berubah saat status draft, jadi urutan dihitung ulang oleh server saat acara dimulai.
- Hanya boleh diubah saat event berstatus `draft`.

### `prizes`

- `id`, `label`, `year`, `unit_no`; unik pada `(year, unit_no)`.
- Seed: 7 unit `Mobil 2026` dan 2 unit `Mobil 2023` (total 9 baris hadiah).
- Sisa hadiah dihitung dari hadiah yang belum punya draw; tidak ada kolom `remaining` terpisah yang bisa melenceng.

### `prewinners`

- `participant_id` (primary key, FK ke `participants` dengan `ON DELETE CASCADE`), `prize_year` (selalu 2023), `created_at`.
- Hanya menyimpan pilihan admin untuk 2 penerima Mobil 2023. Tujuh peserta aktif lainnya otomatis Mobil 2026.
- Saat peserta dinonaktifkan atau dihapus, baris prewinner-nya ikut dihapus dalam transaksi yang sama.
- Saat mulai, server mewajibkan tepat 2 prewinner dan keduanya aktif.

### `events`

- Tabel satu baris (`id = 1`): `status` (`draft` / `running` / `finished`), `run_no`, `started_at`, `finished_at`.
- `run_no` naik setiap kali event dimulai. Nilai ini ikut dikirim ke front sebagai `runId`; spin dari layar yang tertinggal di run lama ditolak.

### `assignments`

- `id`, `participant_id` (unik), `prize_id` (unik), `turn_no` (unik), `created_at`.
- Dibuat sekali saat start sebagai *snapshot* rahasia: urutan A–Z + hadiah tiap peserta.
- Semua peserta aktif tepat punya satu assignment; semua 9 unit hadiah tepat terpakai satu kali.
- Tidak ada endpoint publik yang mengembalikan isi tabel ini.

### `draws`

- `id`, `assignment_id` (unik), `participant_id` (unik), `prize_id` (unik), `prize_year`, `turn_no` (unik), `drawn_at`.
- Satu baris per undian yang sudah benar-benar terjadi. Constraint unik mencegah peserta, hadiah, atau giliran yang sama tercatat dua kali.
- Reset menghapus isi tabel ini; undo menghapus baris terakhirnya.

### `audit_logs`

- `id`, `actor` (username admin atau `front`), `action`, `detail`, `ip`, `created_at`.
- Hanya ditambah, tidak diubah/dihapus dari UI. Reset dan undo pun dicatat.
- Contoh aksi: login berhasil/gagal, tambah/edit/hapus/aktif/nonaktif peserta, set pemenang 2023, mulai, spin, undo, reset, ekspor CSV.
- Detail spin memuat nama peserta dan hadiah/tahun yang didapat, memenuhi "siapa, kapan, dapat apa".

## 6. Aturan Bisnis dan Integritas

### Sebelum mulai (`draft`)

- Admin bisa menambah, mengubah Unit Kerja/Nama, menghapus, dan mengaktifkan/menonaktifkan peserta.
- Jumlah peserta aktif harus **tepat 9** agar bisa mulai, sesuai jumlah hadiah.
- Semua peserta aktif wajib memiliki **Nama** yang terisi sebelum acara bisa dimulai.
- Admin memilih tepat 2 peserta aktif sebagai prewinner Mobil 2023 dengan dua dropdown (pilihan 1 dan pilihan 2, harus berbeda).
- Tombol **Mulai** meminta konfirmasi dan baru berhasil bila semua syarat terpenuhi. Server memeriksa ulang, bukan hanya tombol yang di-disable.

### Transaksi mulai

1. `START TRANSACTION`; kunci baris `events`.
2. Pastikan status `draft`.
3. Ambil peserta aktif dengan `ORDER BY name, unit COLLATE utf8mb4_unicode_ci`; jumlah harus 9 dan semua Nama terisi. Urutan utama adalah Nama, dengan Unit Kerja sebagai pembeda.
4. Pastikan tepat 2 prewinner dan keduanya termasuk peserta aktif.
5. Ambil 9 unit hadiah. Pasangkan unit 2023 ke dua prewinner, unit 2026 ke peserta aktif lainnya. Unit dalam tahun yang sama identik; pemasangan nomor unit tidak memengaruhi hasil.
6. Buat 9 assignment dengan `turn_no` 1–9 mengikuti urutan A–Z.
7. Ubah event menjadi `running`, naikkan `run_no`, isi `started_at`; catat audit.
8. `COMMIT`.

Setelah status bukan `draft`, semua perubahan peserta, prewinner, dan hadiah ditolak server sampai event di-reset.

### Transaksi spin

Front meminta hasil **setelah animasi roda selesai**. Backend yang menentukan peserta berikutnya; roda hanya gerakan visual.

1. `START TRANSACTION`; kunci baris `events` (`SELECT ... FOR UPDATE`).
2. Pastikan status `running`; cocokkan `run_no` dan jumlah draw yang diharapkan dari front (pengaman tab basi, bukan penentu pemenang).
3. Ambil assignment dengan `turn_no` terkecil yang belum punya draw.
4. Insert ke `draws`; constraint unik menjadi penjaga terakhir.
5. Insert audit log.
6. Bila draw terakhir (ke-9) baru saja dibuat, ubah event menjadi `finished` dan isi `finished_at`.
7. `COMMIT`; kembalikan unit kerja, label/tahun hadiah, jumlah draw terbaru, dan status selesai. Nama peserta tidak disertakan dalam respons publik.

Rincian pengaman:

- Request spin membawa `runId` dan `expectedDrawn`. Bila state sudah berubah (tab lain, admin reset, undo), server mengembalikan `409` tanpa mencatat draw. Front lalu memuat state terbaru.
- Transaksi hanya berlangsung selama query singkat; animasi tidak pernah menahan kunci database.
- Bila respons jaringan hilang setelah commit, percobaan ulang dengan state lama akan ditolak `409`. Operator dapat melihat hasil yang sudah tercatat di monitor admin; front akan sinkron ke state terbaru.
- Dua tab yang menekan spin dari state yang sama tidak bisa sama-sama mencatat draw karena `expectedDrawn` hanya cocok untuk satu request.

### Undo dan reset (khusus admin, dengan konfirmasi)

- **Batalkan undian terakhir**: menghapus draw dengan `turn_no` terbesar, mengembalikan event `finished` menjadi `running` bila perlu, dan mencatat audit. Assignment tidak berubah.
- **Reset acara**: menghapus semua draw dan assignment, status kembali `draft`, `started_at`/`finished_at` dikosongkan. Peserta, status aktif, dan pilihan prewinner dipertahankan; audit log tidak dihapus. Dengan begitu acara bisa diulang tanpa memilih ulang peserta.

## 7. Batas Kerahasiaan dan API

### API publik

| Endpoint | Isi | Catatan |
|---|---|---|
| `GET /api/state` | `status`, `drawn`, `total` (9), `runId` | Tanpa nama, tahun pemenang, urutan, jumlah peserta aktif, atau assignment |
| `POST /api/spin` | Body JSON `{ runId, expectedDrawn }`; respons hanya hasil undian saat ini: unit kerja, label/tahun hadiah, jumlah draw, status selesai | Hanya menerima JSON same-origin; memakai transaksi di atas. Nama peserta tidak dikirim ke front. |
| `GET /api/summary` | 9 pemenang setelah event `finished`, terurut menurut giliran (unit kerja + hadiah) | Sebelum `finished`, tidak mengembalikan pemenang |

Semua respons API memakai `Cache-Control: no-store`. Halaman HTML dan aset front tidak memuat daftar peserta atau assignment. Tidak ada endpoint publik "preview urutan" atau "daftar hadiah per tahun".

### Halaman admin

- Semua halaman dan aksi admin membutuhkan sesi login.
- Sesi gagal/tidak ada diarahkan ke login, bukan mengembalikan data.
- Endpoint admin boleh menampilkan nama, urutan A–Z, prewinner, assignment, hasil, log, dan CSV.

### Yang boleh diketahui publik

- Jumlah total hadiah (9) dan jumlah undian yang sudah terjadi.
- Unit Kerja dan tahun hanya untuk undian yang sudah selesai dan sedang ditampilkan. Nama peserta tidak pernah dikirim ke front.
- Setelah semua selesai, ringkasan 9 pemenang.

### Catatan

Halaman depan tidak memakai PIN/login sesuai brief "publik". Artinya, siapa pun yang mengetahui URL layar dapat menekan SPIN selama event berjalan. Bila ini tidak diinginkan, opsi paling kecil adalah kunci layar tambahan sebelum implementasi dimulai.

## 8. Alur Halaman Depan

1. Halaman memuat `GET /api/state`. Bila status `draft`, roda dan progres tetap tampil tetapi tombol nonaktif dengan pesan "Menunggu panitia memulai undian". Nama tidak pernah ada di layar.
2. Saat `running`, layar menampilkan:
   - judul acara,
   - roda dengan jumlah segmen = sisa hadiah (9 → 8 → … → 1), semua segmen berlabel "MOBIL",
   - tulisan "Undian ke-N dari 9" dan titik progres tanpa nama,
   - tombol **SPIN**.
3. Pengguna menekan SPIN. Tombol dinonaktifkan. Roda berputar 5–8 putaran dengan `easeOutQuart` sekitar 4,5 detik dan berhenti di tengah salah satu segmen. Pendaratan dipilih acak di browser dan **tidak** memengaruhi pemenang.
4. Setelah animasi selesai, front memanggil `POST /api/spin` dengan `runId` dan `expectedDrawn`. Selama menunggu respons, tampilkan status memuat yang tenang; tombol tetap nonaktif.
5. Respons sukses: tampilkan modal hasil berisi Unit Kerja dan hadiah (mis. "Mobil 2023"), tanpa Nama peserta, plus konfeti. Tahun tidak pernah tampil di roda.
6. Tombol modal "Lanjut" menutup modal, roda digambar ulang dengan sisa segmen, dan progres maju. Pada undian ke-9, tombol berubah menjadi "Lihat Ringkasan" dan front memuat `/api/summary`.
7. Bila state `finished` saat halaman dibuka/di-refresh, front langsung menampilkan ringkasan 9 pemenang. Bila admin me-reset event, polling state mengembalikan layar ke kondisi menunggu.
8. Bila API gagal atau mengembalikan `409`, tampilkan pesan yang jelas, muat ulang state, dan jangan menampilkan pemenang palsu.

### Perilaku visual

- Latar `#FFFFFF`, surface `#FFFFFF`, surface-2 `#F5F9F6`, border `#D7E4DA`, teks `#0B2A1C`, muted `#4F6357`, hijau `#0E7A3C` / `#127342`, emas gelap `#8A6500` untuk teks/aksen, serta emas terang `#F5C518` / `#FBBF24` untuk tombol dan roda.
- Judul memakai **Russo One**; body memakai **Inter**. Kedua font di-self-host. Chakra Petch tidak dipakai agar hanya ada dua keluarga font.
- CTA utama (SPIN, Lanjut) memakai latar emas terang dengan teks hijau gelap agar kontras tinggi. Permukaan utama putih; hijau dipakai untuk teks utama, border, dan aksen pendukung.
- Gaya: latar putih bersih, aksen hijau–emas, roda hijau-emas, tidak ramai. Ikon berupa SVG, tanpa emoji.
- Logo resmi UNJANI yang diunggah pengguna ditampilkan di atas latar putih pada layar depan, login admin, dan topbar admin; favicon berasal dari logo yang sama.
- Ringkasan akhir: 9 kartu pemenang berisi nomor giliran, Unit Kerja, dan tahun mobil; Nama peserta tidak ditampilkan.
- Admin memakai bahasa visual yang sama, tetapi lebih padat dan fungsional.

### Aksesibilitas

- Kontras teks minimal 4,5:1; target sentuh minimal 44×44 px.
- Tombol nyata (bisa keyboard), `aria-label` untuk kontrol ikon, dan fokus yang terlihat.
- Modal memakai `role="dialog"`, `aria-modal="true"`, judul yang terasosiasi, fokus masuk ke tombol "Lanjut", fokus kembali ke SPIN setelah ditutup, dan fokus tidak keluar dari modal.
- `prefers-reduced-motion`: tidak ada putaran panjang dan tidak ada konfeti; hasil tetap muncul setelah request backend selesai.
- Teks status memakai live region agar pembaca layar mendapat informasi "sedang mengundi"/"hasil sudah ada".
- Tata letak responsif dari layar proyektor 16:9 sampai ponsel; tidak ada scroll horizontal.

## 9. Halaman Admin

### Login

- Form username + password, pesan error generik.
- Password diverifikasi terhadap hash scrypt; sesi diregenerasi setelah login berhasil.
- Pembatasan percobaan login per IP (mis. 5 kegagalan/10 menit) di memori proses.
- Logout memakai POST + CSRF dan menghapus sesi.

### Dashboard (satu halaman, beberapa bagian)

1. **Status acara**: draft/berjalan/selesai, tombol Mulai, Batalkan undian terakhir, Reset (semua dengan konfirmasi, validasi server, dan audit).
2. **Peserta**: tabel Unit Kerja + Nama, status aktif, tombol aktif/nonaktif, edit inline kedua kolom, hapus, dan form tambah Unit Kerja + Nama. Indikator "9 peserta aktif dari 9 yang dibutuhkan" dan peringatan bila Nama aktif masih kosong.
3. **Hadiah**: daftar stok tetap (7 Mobil 2026, 2 Mobil 2023) dan sisa per tahun. Tidak ada edit stok.
4. **Pemenang Mobil 2023 (rahasia)**: dua dropdown peserta aktif berlabel `Nama — Unit Kerja`, tombol simpan. Hanya untuk status draft.
5. **Urutan Undian A–Z (rahasia)**: daftar peserta aktif terurut berdasarkan Nama (Unit Kerja sebagai sublabel); setelah mulai memakai snapshot assignment.
6. **Monitor**: tabel Nama, Unit Kerja, dan hasil (sudah spin/belum, hadiah/tahun, waktu), sisa hadiah. Diperbarui dengan polling ringan saat berjalan.
7. **Audit log**: tabel waktu, aktor, aksi, detail; 100 entri terbaru.
8. **Export CSV** hasil undian: kolom No, Unit Kerja, Nama, Hadiah, Tahun, Waktu. Nilai yang diawali karakter formula (`=`, `+`, `-`, `@`) dinetralkan untuk mencegah CSV injection.

### Perilaku kunci

- Semua form POST admin memakai token CSRF session.
- Tombol/aksi yang tidak valid untuk status saat ini disembunyikan atau dinonaktifkan; server tetap menolak bila dipanggil langsung.
- Setelah mulai, tabel peserta dan pilihan prewinner menjadi baca-saja.
- Konfirmasi Mulai menjelaskan bahwa peserta dan pemenang 2023 akan dikunci.
- Konfirmasi Reset menjelaskan bahwa semua hasil undian dihapus, tetapi peserta dan pilihan prewinner tetap ada.

## 10. Keamanan

- Semua query memakai prepared statement (`mysql2` execute dengan placeholder).
- Validasi server: Unit Kerja (trim, wajib, 1–100 karakter, tanpa karakter kontrol, unik case-insensitive), Nama (trim, 0–100 karakter, tanpa karakter kontrol; wajib terisi untuk semua peserta aktif saat mulai), ID integer, pilihan prewinner harus dua ID berbeda yang aktif, batas jumlah peserta aktif, status event, isi body JSON spin.
- Output EJS di-escape; tidak ada HTML pengguna yang dirender mentah.
- Password: `scrypt` dengan salt acak, dibandingkan `timingSafeEqual`; tidak ada password default di repo.
- Sesi: cookie `HttpOnly`, `SameSite=Lax`, `Secure` saat HTTPS; `trust proxy`; ID sesi digenerasi ulang setelah login; masa hidup terbatas.
- CSRF: token session untuk seluruh form admin. `POST /api/spin` menerima JSON same-origin (tanpa CORS) dan menolak content type lain, sehingga form lintas situs tidak bisa memicu spin.
- Header keamanan lewat `helmet`: CSP tanpa inline script, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, referrer policy.
- Tidak ada data sensitif di query string, log browser, atau aset statis. `.env` tidak ikut dibagikan.
- Error publik dibuat generik; detail error hanya di log server. Tidak ada stack trace ke browser.
- Login throttle dan audit login gagal.

### Batasan yang disadari

- Sesi admin disimpan di memori proses (default `express-session`) karena hanya satu admin dan satu proses. Restart Node membuat admin harus login ulang; state acara tetap aman di MySQL. Ini ditandai `ponytail:` di kode. Bila kelak multi-proses, pindahkan sesi ke penyimpanan persisten.
- Aplikasi tidak membuat bukti publik bahwa urutan/assignment tidak dimanipulasi; ini memang bukan tujuannya.
- Front yang publik dapat dipicu siapa pun yang tahu URL-nya (lihat bagian 7).

## 11. Penanganan Kasus Tepi

- Jumlah peserta aktif bukan 9, ada peserta aktif tanpa Nama, prewinner belum 2, atau prewinner nonaktif → server menolak start dengan pesan yang menunjuk bagian yang harus diperbaiki.
- Admin menonaktifkan prewinner → pilihan prewinner peserta itu dihapus; start terblokir sampai admin memilih pengganti.
- Menambah peserta saat sudah ada 9 aktif → start terblokir sampai ada yang dinonaktifkan. Tidak ada auto-delete.
- Unit Kerja duplikat/sama setelah trim/case → ditolak. Nama boleh sama; Unit Kerja menjadi pembeda urutan.
- Dua tombol spin ditekan dari state sama → hanya satu yang mencatat draw; yang lain mendapat `409` dan sinkron.
- Refresh di tengah animasi → belum ada draw yang tercatat; halaman kembali ke state terbaru.
- Admin reset saat layar sedang beranimasi → request spin berikutnya ditolak; layar kembali ke draft.
- Database tidak tersedia → request admin/spin gagal dengan pesan ramah; tidak ada perubahan sebagian karena transaksi.
- Restart Node di tengah acara → sesi admin hilang, event dan hasil tetap di MySQL, layar publik memulihkan state lewat polling.
- Semua undian selesai → event otomatis `finished`; ringkasan tersedia. Undo mengembalikan status `running`.

## 12. Pengujian dan Verifikasi

### Pengecekan inti yang dapat dijalankan

`npm test` memakai test runner bawaan Node dan database MySQL khusus test (nama DB berakhiran `_test` agar tidak menyentuh data acara). Cakupan minimal:

- urutan A–Z berdasarkan Nama (dengan Unit Kerja sebagai pembeda) menghasilkan giliran yang benar;
- dua prewinner mendapat unit Mobil 2023, tujuh peserta lain mendapat Mobil 2026;
- 9 kali draw menghasilkan 9 peserta dan 9 unit hadiah berbeda tanpa duplikat;
- dua spin bersamaan dari state yang sama hanya menghasilkan satu draw;
- start ditolak bila jumlah aktif/prewinner tidak valid;
- undo/reset mengembalikan state dan assignment dengan benar;
- payload API publik tidak memuat Nama peserta atau assignment; Nama tetap tidak dikirim bahkan setelah spin.

### Verifikasi manual dan browser

- Alur penuh: login → isi Nama → atur 9 Unit Kerja aktif → pilih 2 prewinner → mulai → 9 spin di front → ringkasan → CSV → reset.
- Cek jaringan: `/api/state` sebelum spin tidak memuat nama atau tahun pemenang; `/api/summary` sebelum selesai tidak mengembalikan pemenang.
- Visual proyektor (1920×1080) dan ponsel; keyboard-only; `prefers-reduced-motion`; kontras; target sentuh; fokus modal.
- Dokumentasikan limitasi dan hasil pengecekan di laporan akhir.

## 13. Rencana Serah Terima

- `database/schema.sql` + `database/seed.sql` (11 Unit Kerja, 9 unit hadiah, event draft), ditambah migrasi `database/migrations/001-unit-kerja-dan-nama.sql` untuk database versi sebelumnya.
- Aplikasi berjalan: halaman admin dan front.
- Test logika inti yang dapat dijalankan.
- README berisi langkah lokal (XAMPP/Node) dan AApanel (MySQL, environment, `npm ci --omit=dev`, buat admin, start Node project, reverse proxy HTTPS).
- Laporan akhir: keputusan desain singkat, hasil verifikasi, limitasi.

## 14. Keputusan yang Diajukan untuk Approval

1. Seed 11 Unit Kerja semuanya aktif; admin mengisi Nama, menonaktifkan 2 agar menjadi **9 peserta aktif**, dan wajib memilih **2 prewinner** sebelum mulai. "Dari 11" pada brief menjadi "dari 9".
2. Peserta memiliki dua field: **Unit Kerja** (fakultas) dan **Nama** (orang yang diundi). Urutan A–Z memakai Nama, bukan Unit Kerja. Pengumuman publik (modal dan ringkasan) hanya menampilkan Unit Kerja + hadiah; monitor admin dan CSV tetap menampilkan Nama untuk kebutuhan panitia.
3. Front memanggil spin setelah animasi selesai; backend tetap satu-satunya penentu hasil. Pengaman `runId` + `expectedDrawn` dipakai.
4. Undo undian terakhir disertakan (khusus admin, dengan konfirmasi), selain reset penuh.
5. Reset mempertahankan data peserta, status aktif, dan pilihan prewinner; hanya hasil undian, assignment, dan status event yang direset. Audit log tetap.
6. Font di-self-host; tidak ada CDN runtime.
7. Front tidak memakai PIN sesuai brief "publik". Bila perlu dikunci, mohon sebutkan sebelum implementasi.

Setelah dokumen ini disetujui: susun rencana implementasi, jalankan `ui-ux-pro-max` untuk design system, lalu mulai menulis kode.

## 15. Amendemen 2026-12-16: 10 Varian Layar Depan (sebagian digantikan Addendum)

Setelah umpan balik bahwa roda lama belum memuaskan dari sisi UI/UX dan animasi, layar depan dirombak menjadi **10 varian panggung** yang dapat dipilih operator:

1. Kocok Bola
2. Papan Putar (split-flap)
3. Amplop Bersegel (font display Cormorant Garamond)
4. Kartu Terpilih
5. Papan Marmer
6. Brankas
7. Tirai Seremoni
8. Nota Undian
9. Tipografi Kinetik
10. Domino

Keputusan implementasi:

- **Hanya front:** varian adalah modul mandiri di `public/js/variants/` dengan kontrak `setState`, `anticipate`, `reveal`, `reset`, dan `refresh`. Tidak ada perubahan API, skema, database, atau alur backend.
- **Pemilihan:** pemilih **Tampilan** di footer atau query string `?varian=1..10` (kunci seperti `papan` juga diterima). Default **01 Kocok Bola**. Memilih varian memuat ulang halaman; pilihan tidak disimpan di database/browser.
- **Alur aman tetap sama:** animasi berjalan lebih dulu tanpa mengetahui pemenang, lalu `POST /api/spin` dipanggil dengan `runId` + `expectedDrawn`; hasil resmi tetap di modal `<dialog>` dan ringkasan bersama. Semua varian hanya menampilkan Unit Kerja + hadiah.
- **Tipografi:** Sora (display) + DM Sans (body) untuk layar depan; IBM Plex Mono untuk label mesin/papan; Cormorant Garamond khusus varian Amplop. Russo One + Inter tetap untuk login/admin. Semua font di-host sendiri.
- **Komponen bersama:** header putih kompak rata kiri, panel progres putih, pemilih varian di footer, modal hasil, dan ringkasan akhir. Setiap varian mengisi area panggung dengan mekanisme dan animasinya sendiri.
- **Aksesibilitas:** panggung visual `aria-hidden`; status `aria-live`, modal native, fokus kembali ke tombol/judul, target 44 px, dan `prefers-reduced-motion` melewati animasi panjang.
- **Status lama:** CSS `.wheel-*`, `public/js/wheel.js`, dan markup roda dihapus. Dokumen bagian awal yang menyebut roda merupakan catatan historis sebelum amendemen ini.

Verifikasi lengkap ada di [laporan verifikasi](../../verification.md).

---

## Addendum 2026-12-16: Evaluasi Halaman Utama dengan antislop

1. **Lingkup:** halaman depan publik `/` dan seluruh state; panel admin tidak diubah.
2. **Idle tenang:** semua loop idle dihapus (orbit, pulse status, breathe dot progres, aura modal, glint/glow varian). Boot, spinner sibuk, dan koreografi terpicu tetap ada. Idle berjalan 0 di desktop dan 11 varian.
3. **Status dan label:** pill status menjadi teks biasa dengan titik status; label footer/tag/ringkasan memakai huruf biasa; ukuran label kecil naik dari 8,6-10,9 px menjadi 10,9-13,1 px.
4. **Aksesibilitas:** Escape menutup modal dan fokus kembali; skip link 44 px; link pratinjau 44 px; label aksesibel tombol pratinjau memuat label terlihat; ring fokus 5,33:1; border tombol dan penanda progres 5,33:1.
5. **Ringkasan datar:** garis dekoratif dan bayangan di setiap kartu dihapus; eyebrow duplikat dihapus.
6. **Guard:** `--choreo-version: 6`.
7. **Verifikasi:** 35 test lulus; 9 lebar layar; semua state; kontras; keyboard; idle 0; Gate antislop PASS di laporan verifikasi bagian 12.

---

## Addendum 2026-12-16: Kartu Terpilih, Tumpuk lalu Melebar, Dikocok, Berterbangan, Satu Kartu Terbuka

1. **Urutan baru:** 9 kartu menumpuk saat idle; saat Tarik Kartu kartu mengencang lalu melebar menjadi 9 kartu (busur di layar lebar, kisi 3x3 di layar sempit), berkumpul dan dikocok saling timpa dalam tiga lintasan paket kiri-kanan, berterbangan radial ke segala arah, lalu satu kartu terpilih kembali ke tengah dan terbuka 180 derajat.
2. **Layout:** posisi dan skala dihitung dari ruang aman layar; semua kartu utuh di 1920 sampai 320 px; tidak menabrak header, panel, atau footer. Kartu belakang memudar ke 0,2 saat kartu pilihan terbuka.
3. **Durasi:** 3,0 detik antisipasi + 1,3 detik reveal; gerak aktual sekitar 4,14 detik, di bawah 5 detik.
4. **Mobile dan reduced motion:** panggung digulir ke tampilan sebelum animasi; reduced motion langsung menampilkan kartu terbuka di tengah tanpa animasi.
5. **Guard:** `--choreo-version: 7`.
6. **Verifikasi:** 8 lebar layar, slow motion 0,15x, 4 undian nyata desktop/mobile, reduced motion, guard 7, 35 test; Gate antislop scoped PASS di laporan verifikasi bagian 13.

---

## Addendum 2026-12-16: Footer Tanpa Blok Status Tampilan

1. **Penghapusan:** blok `.variant-status` di footer layar depan dihapus seluruhnya: ikon varian, label "Tampilan aktif", nama varian, tag "Pratinjau", dan tautan "Kembali ke tampilan acara".
2. **Footer baru:** hanya satu baris "Panitia Undian Fakultas UNJANI", terpusat di semua lebar.
3. **Mode pratinjau:** tetap ditandai oleh pill "Mode pratinjau" di header desktop, status panel "Mode pratinjau: ...", dan eyebrow modal; pilihan tampilan tetap di admin.
4. **Kode:** referensi JS dihapus; 100 baris CSS status dihapus; guard `--choreo-version: 8`.
5. **Verifikasi:** 8 lebar, Roda, Kartu, preview, modal, ringkasan, reduced motion, guard 8, 35 test; Gate antislop scoped PASS di laporan verifikasi bagian 14.

---

## Addendum 2026-12-16: Header Tanpa Status "Acara berlangsung"

1. **Penghapusan:** blok `.event-pill` di header dihapus seluruhnya: titik status dan teks "Acara berlangsung"/"Belum dimulai"/"Acara selesai"/"Mode pratinjau".
2. **Sumber status:** status undian tetap di panel kontrol; mode pratinjau di status panel dan eyebrow modal; state selesai di ringkasan. Header kini hanya brand.
3. **Kode:** referensi `eventPill`, `eventPillText`, `statePillLabels`, dan `updateEventPill()` dihapus; 60 baris CSS status dihapus; guard `--choreo-version: 9`.
4. **Verifikasi:** 8 lebar, normal, draft, selesai, preview, Roda, guard 9, 35 test; Gate antislop scoped PASS di laporan verifikasi bagian 15.

---

## Addendum 2026-12-16: Identitas "Undian Hadiah UNJANI", Footer ©, Logo Tanpa Card

1. **Nama aplikasi:** "Undian Fakultas UNJANI" menjadi "Undian Hadiah UNJANI" di judul, header, boot, varian (Domino, Kartu, Marmer, Nota, Tipografi), admin, login, log server, test, dan dokumentasi.
2. **Footer:** "© Universitas Jenderal Achmad Yani", satu baris terpusat.
3. **Logo:** `.brand-logo` di header, login, dan admin tampil tanpa card; latar, radius, dan bayangan dihapus; `mix-blend-mode: multiply` membuat latar putih logo menyatu dengan halaman. File logo tidak berubah; tidak ada aset baru. Logo boot screen tetap memakai bingkainya sendiri.
4. **Guard:** `--choreo-version: 10`.
5. **Verifikasi:** 8 lebar, desktop/mobile, login, admin, varian, ringkasan, guard 10, 35 test; Gate antislop scoped PASS di laporan verifikasi bagian 16.

---

## Addendum 2026-12-16: Efek Suara Roda/Kartu dan Panel Ringkas "Undian ke-1 dari 9"

1. **Suara:** modul lokal `public/js/sound.js` (Web Audio API, tanpa file audio) untuk Roda (angin, tik melambat, kunci, lonceng hasil) dan Kartu (tap tumpukan, sapuan, enam tik riffle, sebar, pilih, buka, lonceng, hadiah). AudioContext hanya dibuat setelah gestur; tidak ada autoplay.
2. **Kontrol:** tombol "Suara aktif / Suara mati" 44 px hanya untuk Roda dan Kartu, `aria-pressed`, fokus terlihat, preferensi di `localStorage`; mute menghentikan node aktif dan menjeda konteks; varian lain tetap bisu.
3. **Panel kanan:** blok besar `UNDIAN KE- / 1 / DARI 9` menjadi satu baris kecil `Undian ke-1 dari 9`; nama fakultas pemenang tampil di bawahnya setelah undian selesai sampai undian berikutnya dimulai. Nomor maju dan nama dikosongkan saat tombol ditekan; sinkronisasi/undo/reset membersihkan nama lama.
4. **Guard:** `--choreo-version: 11`.
5. **Verifikasi:** instrumentasi audio, mute/persistensi, reduced motion, dua undian nyata, tujuh lebar, guard 11, 35 test; Gate antislop scoped PASS di laporan verifikasi bagian 17.

---

## Addendum 2026-12-16: Unit Kerja Giliran Berikutnya (`nextUnit`)

1. **Kebutuhan:** di atas titik progres, di bawah "Undian ke-N dari 9", tampil Unit Kerja yang giliran berikutnya menekan tombol. Operator mengonfirmasi acara berjalan di satu perangkat, satu acara, tanpa akses lain.
2. **Data:** `GET /api/state` dan `POST /api/spin` mengirim `nextUnit` (Unit Kerja assignment berikutnya; `null` saat draft, selesai, atau setelah undian terakhir). Nama peserta, hadiah, tahun, prewinner, urutan penuh, dan assignment lain tetap tidak dikirim.
3. **Kebijakan privasi:** sebelumnya tidak ada Unit Kerja sebelum spin; sekarang hanya `nextUnit` yang dikirim untuk panel panggilan. Ini memperlihatkan Unit Kerja pemenang ronde berikutnya lebih awal dan hanya untuk acara satu perangkat; README bagian Keamanan, Privasi, dan Limitasi diperbarui dan test privasi disesuaikan.
4. **Perilaku panel:** nomor ronde dan titik progres sejajar; nama giliran tetap tampil selama animasi/modal; setelah modal ditutup panel maju ke ronde dan Unit Kerja berikutnya; undo menampilkan kembali Unit Kerja yang dibatalkan; reset/draft menyembunyikan nama; pratinjau memakai "Fakultas Contoh".
5. **Guard:** `--choreo-version: 12`.
6. **Verifikasi:** 35 test, dua undian nyata, Roda/Kartu pratinjau, audio, tujuh lebar, guard 12, undo/reset, live setelah restart; Gate antislop scoped PASS di laporan verifikasi bagian 18.

---

## Addendum 2026-12-16: Logo UNJANI di Result Card

1. **Kebutuhan:** medali bintang di `.result-medallion` diganti logo UNJANI, tanpa lingkaran emas, glow, atau bingkai.
2. **Markup:** `.result-medallion` (tetap `aria-hidden="true"`) berisi `<img src="/img/logo-unjani.png" alt="" width="512" height="512">`; SVG bintang dihapus.
3. **Gaya:** wadah transparan, 64-84 px, `mix-blend-mode: multiply` pada wadah agar latar putih logo menyatu dengan kartu; `img` tanpa blend. Animasi pop hanya geser dan skala, tanpa rotasi crest; reduced motion tetap.
4. **Guard:** `--choreo-version: 13`.
5. **Verifikasi:** 35 test, modal pratinjau dan nyata, tujuh lebar termasuk 320×568, guard 13; Gate antislop scoped PASS di laporan verifikasi bagian 19.

---

## Addendum 2026-12-17: Roda Undian Lambat (Varian 12) dan Fanfare Hasil Semua Varian

1. **Varian ke-12:** `roda-lambat` / "Roda Undian Lambat", memakai panggung Roda yang sama dengan 14-16 putaran, wind-up 620 ms, putar 35.000 ms, reveal 1.400 ms; roda cepat tetap 3,6 detik.
2. **Deselerasi:** kurva Roda yang sama; kecepatan puncak sekitar 0,92 putaran/detik lalu turun bertahap sampai berhenti di penunjuk.
3. **Jeda/Lanjutkan:** tombol 44 px khusus selama putaran lambat (di atas 5 detik); membekukan kanvas, sinar WAAPI, dan suara; melanjutkan sisa putaran; reduced motion melewati putaran panjang dan menyembunyikan tombol.
4. **Fanfare semua varian:** cue `fanfare` (brass, lonceng, simbal, bass drum, applaus sintetis) diputar di `showResult()` saat modal kartu hasil muncul untuk 12 varian dan pratinjau; tombol suara tampil di semua varian; mute dan preferensi tetap; tanpa autoplay.
5. **Ikon:** `roda-lambat.svg` turunan ikon Roda dengan jam kecil; admin menampilkan 12 varian; guard 14.
6. **Verifikasi:** 35 test, putaran penuh 35,17 detik + reveal, jeda membekukan kanvas/suara, 12 varian memutar fanfare, mute, audit offline puncak 0,492 tanpa clipping; Gate antislop scoped PASS di laporan verifikasi bagian 22.

---

## Addendum 2026-12-17: Kartu Terpilih 10 Detik dengan Lima Lintasan Kocok

1. **Durasi:** Kartu Terpilih (varian 4) memakai `anticipateMs: 8700` + `revealMs: 1300` = 10.000 ms; total klik ke modal terukur sekitar 10,4 detik.
2. **Koreografi:** 5 lintasan kocok (10 persilangan), busur angkat 11 px di setiap persilangan, ayunan/hover saat kartu melebar, gather dan sebar yang diperlambat; 30 keyframe kartu belakang dan 31 kartu utama.
3. **Jeda animasi:** `pauseControl: true`; tombol 44 px "Jeda animasi / Lanjutkan animasi" (label generik untuk Roda Lambat dan Kartu) membekukan animasi WAAPI kartu dan suara; resume menjadwalkan sisa cue dan meneruskan animasi; `runToken` mencegah pose basi saat reset.
4. **Suara:** 10 tik riffle, whoosh kocok, sebar, pilih; reveal dan fanfare tetap.
5. **Guard:** `--choreo-version: 15`.
6. **Verifikasi:** 35 test, durasi 8,7 + 1,3 detik, jeda membekukan pose dan audio, reduced motion, mobile 390, guard 15; Gate antislop scoped PASS di laporan verifikasi bagian 23.

---

## Addendum 2026-12-17: Rebrand Kendaraan Dinas, HADIAH 0X, dan Logo UNJANI di Pusat Roda

1. **Identitas:** "Undian Hadiah UNJANI" menjadi **"Undian Kendaraan Dinas UNJANI"** di judul, boot, header, varian, admin, login, dan log server; "SEREMONI UNDIAN HADIAH" menjadi **"SEREMONI UNDIAN"**. Teks merek di dalam varian (Kartu, Marmer, Nota, Tipografi, Domino) ikut diperbarui.
2. **HADIAH 0X:** modal hasil menampilkan badge `HADIAH 0X` di samping nama hadiah, masuk `aria-describedby`. Pada Roda/Roda Lambat nilainya diambil dari segmen yang ditunjuk jarum (`resultLabel()`), dan plakat menampilkan `Hasil Undian · HADIAH 0X` yang sama. Pada varian lain nilainya mengikuti nomor undian; pratinjau = HADIAH 01.
3. **Pusat Roda:** bintang SVG di `.roda-hub` diganti logo resmi `/img/logo-unjani.png` (88% medali) dalam medali putih berbingkai emas; bintang penunjuk tetap.
4. **Guard:** `--choreo-version: 16`; tanpa aset baru.
5. **Verifikasi:** 35 test; 12 varian memakai merek baru; Roda nyata menampilkan HADIAH 04 yang sama dengan segmen di bawah jarum; reduced/Kartu HADIAH 01; mobile 390/320; login/admin; hub logo termuat; Gate antislop scoped PASS di laporan verifikasi bagian 24.

---

## Addendum 2026-12-17: Hapus Status Sibuk Roda Lambat dan Tombol Jeda Animasi

1. **Status sibuk Roda Lambat dihapus:** `busyText` Roda Lambat kosong; `#statusText` kosong selama 35 detik putaran. Ruang status tetap (`min-height`) agar panel tidak melompat. `revealText` singkat tetap tampil saat reveal.
2. **Tombol Jeda dihapus dari UI:** markup `#pauseButton` dihapus dari halaman; `pauseControl` dihapus dari Roda Lambat dan Kartu Terpilih. Tidak ada tombol jeda di DOM; metode pause/resume internal tidak lagi memiliki pemicu.
3. **Konsekuensi antislop:** R-39 pengecualian terdokumentasi atas permintaan eksplisit operator. Reduced motion, mute, fanfare, tanpa autoplay, dan tanpa loop tetap.
4. **Deskripsi admin:** Roda Lambat "berhenti sendiri di penunjuk" dan "berjalan sampai selesai tanpa tombol jeda"; Kartu tanpa penyebutan tombol Jeda.
5. **Guard:** `--choreo-version: 17`; test front melarang `Jeda animasi|pauseButton` di HTML.
6. **Verifikasi:** 35 test; status kosong pada 1,6 dan 4,1 detik; 0 tombol jeda; tinggi panel tetap 455 px; mobile 390; Kartu reduced; modal HADIAH tetap; Gate scoped PASS di laporan bagian 25.

---

## Addendum 2026-12-17: Kartu Hasil - MOBIL + Tahun sebagai Informasi Utama

1. **Urutan modal:** logo, eyebrow, SELAMAT!, divider, HADIAH 0X, blok hadiah (MOBIL + tahun), nama Unit Kerja kecil di bawah, tombol. `aria-describedby` menjadi `resultHadiah resultPrize resultFaculty`.
2. **Tipografi:** `Mobil` bold 700 besar (73,6 px di 1920; 42,9 px di 390; 35,2 px di 320); tahun bold 800 DM Sans dalam sorotan emas solid `#F5C518` (48/27,3/23,2 px); fakultas kecil muted `#4F6357` weight 600 (17,92/15,6/15,2 px) di bawah hadiah.
3. **Data:** label dipecah saat runtime oleh `setResultPrize()`; tahun tidak di-hardcode di front; placeholder "Tahun"; "Mobil Contoh" menjadi Mobil + Contoh.
4. **HADIAH:** badge dibuat block-level agar selalu di atas blok hadiah.
5. **Guard 18:** test menambah kelas model/tahun dan urutan `#resultPrize` sebelum `#resultFaculty`.
6. **Verifikasi:** 35 test; 1920/390/320/1280; orderOk, ukuran, tinggi kartu, tombol terlihat, tanpa overflow; kontras tahun 10,6:1 dan fakultas 6,5:1; Gate scoped PASS di laporan bagian 26.

---

## Addendum 2026-12-17: Jarum Roda Berlogo UNJANI dan Bergerak Realistis

1. **Logo pada kepala jarum:** bintang di SVG penunjuk diganti `<image href="/img/logo-unjani.png">` 32×32 dalam medali putih berbingkai emas (clip lingkaran); gradien bintang dihapus. Bintang di pusat roda sudah diganti sebelumnya.
2. **Gerak fisik:** animasi WAAPI satu kali yang menahan jarum dihapus; `drivePointer()` dipanggil setiap frame dalam `frame()` menggunakan `instantSpeed` dan arah rotasi untuk tilt, lift, dan sway; amplitudo/frekuensi mengikuti kecepatan lalu mereda. Transform inline hanya saat `.is-spinning`; dibersihkan saat selesai/reset; reveal pop tetap.
3. **CSS:** `.vm-roda.is-spinning .roda-pointer { animation: none; }`; keyframes buzz dihapus; reduced motion tetap membekukan jarum.
4. **Guard 19:** tanpa aset baru; tanpa timer/listener baru; transform-only.
5. **Verifikasi:** Roda cepat 10/10 transform berbeda, tilt -1,14°..11,02°; Roda Lambat bergerak di 1,5/6/12/20/30 detik dengan amplitudo mengecil; mobile 390 8/8 berbeda; guard 19; 35 test; Gate scoped PASS di laporan bagian 27.

---

## Addendum 2026-12-17: Hapus Nama Unit Kerja Giliran Berikutnya dari Panel

1. **Panel:** `<p class="round-faculty" id="roundFaculty">` dihapus dari `public/index.html`; `roundFaculty` dan penulisan `nextUnit` di panel dihapus dari `front.js`; `.round-faculty` dihapus dari `style.css`. Panel hanya menampilkan nomor undian, progres, tombol, dan sisa hadiah.
2. **API:** `nextUnit` tetap dihitung dan dikirim di `/api/state` dan `/api/spin`; hanya tidak dirender di panel. Nama Unit Kerja tetap muncul di modal hasil (kecil di bawah hadiah) dan ringkasan.
3. **Guard 20:** test menambah larangan `roundFaculty|round-faculty` di HTML.
4. **Verifikasi:** 12 varian tanpa baris fakultas di panel; Roda Lambat 1920/390; modal Kartu tetap menampilkan `#resultFaculty`; panel 424 px desktop/311 px mobile; guard 20; 35 test; Gate scoped PASS di laporan bagian 28.

---

## Addendum 2026-12-17: Urutan Undian A-Z Berdasarkan Nama Fakultas/Unit Kerja

1. **Urutan mulai:** `startEvent()` dan pratinjau admin memakai `ORDER BY unit, name` (sebelumnya `name, unit`). A-Z mengikuti nama Unit Kerja/fakultas; Nama hanya pembeda bila Unit Kerja sama.
2. **Prewinner dan hadiah:** tetap ditentukan pilihan panitia; posisi giliran mengikuti urutan baru. Data uji: Kartika Sari (Ekonomi dan Bisnis) giliran 1 Mobil 2023; Budi Santoso (Kedokteran) giliran 5 Mobil 2023; lainnya Mobil 2026.
3. **Admin:** teks peserta, pratinjau draft, dan penjelasan running diperbarui; running menjelaskan urutan dibekukan dan acara lama tetap memakai urutannya.
4. **Test:** EXPECTED_WINNERS/NAMES/UNITS/YEARS, CSV baris 1 dan 5, nama test diperbarui; 35 test lulus.
5. **Acara berjalan:** tidak diurutkan ulang otomatis; aturan baru berlaku saat mulai dari draft (reset dulu untuk acara lama). Guard tetap 20.
6. **Verifikasi:** snapshot start, spin, ringkasan, CSV, pratinjau admin; Gate scoped PASS di laporan bagian 29.

---

## Addendum 2026-12-17: Hapus Plakat Panggung Roda

1. **Markup/animasi:** `plaque`, `crest`, `kicker`, `unit`, `rule`, `prize` beserta seluruh animasi reveal-nya dihapus dari `roda.js`; `stage.append` hanya canvas, cincin, percikan, pointer, hub. `clearPlaque()` dan impor `setMaskedWords`/`rosetteBadge` dihapus.
2. **Hasil:** reveal berakhir pada roda yang berhenti + sinar/cincin/percikan, lalu modal kartu hadiah (HADIAH, fakultas kecil, MOBIL + tahun). `resultHadiahLabel`/`resultLabel()` tetap.
3. **CSS:** aturan `.roda-plaque*` menjadi netral/tak terpakai; guard 21.
4. **Test:** asersi `roda.js` tanpa `roda-plaque`; 35 test lulus.
5. **Verifikasi:** 0 plakat di idle/berputar/reveal/modal/setelah tutup, Roda Lambat 1920/390, guard 21; 0 error; Gate scoped PASS di laporan bagian 30.

---

## Addendum 2026-12-17: Hapus Judul Rail "Roda Undian Lambat"

1. **Rail Roda Lambat:** `railTitle` tidak dibuat untuk varian lambat; rail memakai `.roda-rail--meta-only` dengan `justify-content: flex-end`; hanya "Sisa n hadiah" di kanan. Tidak ada teks "Roda Undian Lambat" di panggung.
2. **Roda cepat:** tetap menampilkan "RODA UNDIAN". Nama varian tetap di admin dan judul tab untuk operasional.
3. **Guard 22:** test asersi `roda.js` tidak memuat string `'Roda Undian Lambat'`.
4. **Verifikasi:** 35 test; Roda Lambat 1920/390; Roda cepat; 0 judul di rail; meta rata kanan; 0 error; Gate scoped PASS di laporan bagian 31.

---

## Addendum 2026-12-17: Kembalikan Nama Unit Kerja Giliran Berikutnya di Panel

1. **HTML:** `<p class="round-faculty" id="roundFaculty" hidden></p>` dikembalikan di panel setelah baris nomor + suara.
2. **Front:** `roundFaculty` dan `setRoundLine(round, unit)` serta `nextUnit` di `renderProgress` dipulihkan; nama tampil saat running dan hidden saat tidak ada.
3. **CSS:** `.round-faculty` dipulihkan; guard 23.
4. **Test:** asersi HTML kembali `assert.match(html, /id="roundFaculty"/)`; 35 test lulus.
5. **Verifikasi:** Roda Lambat 1920/390 menampilkan nextUnit nyata (data uji: Fakultas Ekonomi dan Bisnis); 12 varian; guard 23; 0 error; Gate scoped PASS di laporan bagian 32.

---

## Addendum 2026-12-16 (lanjutan) — Kartu Terpilih Versi Mewah

Permintaan operator: kartu dikocok, lalu bertebaran, dan berhenti saat hadiah muncul; animasi dibuat semewah mungkin. Perubahan hanya pada panggung Kartu Terpilih:

1. **Kocok dan sebar.** Kipas menutup menjadi dek, terbelah dua paket, di-riffle, lalu 8 kartu belakang diledakkan keluar dalam satu gelombang. Setiap kartu berputar 3D penuh dan mendarat di formasi sayap mengelilingi kartu pilihan. Kartu utama terangkat dan hover di tengah; 22 percikan, cincin, sinar, dan sheen menyertai sebaran.
2. **Berhenti saat hadiah muncul.** Saat reveal, kartu pilihan berputar 540° dua lapis dengan tumble `rotateZ`/`rotateX` dan overshoot; 3 cincin emas, sinar matahari, aura, dan 22 percikan mengiringi. Delapan kartu belakang menyelesaikan ayunan terakhir dan berhenti sekitar 0,84 durasi reveal, tepat saat kartu hadiah mendarat. Tidak ada loop; tableau akhir statis.
3. **Durasi:** antisipasi 3,3 detik + reveal 1,9 detik. Properti animasi tetap `transform`/`opacity`; tidak ada animasi layout.
4. **Reduced motion:** seluruh koreografi dilewati; kartu langsung berada pada tableau akhir (terbalik, formasi sayap, sinar 0,62). Blok reduced-motion mematikan semua transisi CSS di `.front-v2` agar perubahan kelas akhir berlaku seketika.
5. **Guard CSS:** penanda dinaikkan ke `--choreo-version: 3`; halaman lama dengan CSS versi 1/2 memuat ulang otomatis saat modul baru dimuat.
6. **Verifikasi:** 35 test lulus; tiga undian nyata di DB tes termasuk nama Unit Kerja panjang; mobile 390×844; reduced motion; 0 error. Detail di [laporan verifikasi](../../verification.md) bagian 9.

---

## Addendum 2026-12-16 (lanjutan) — Kartu Satu Layar Penuh, Tidak Terpotong

Permintaan operator: animasi boleh menutupi seluruh layar, asalkan kartu tidak terpotong.

1. **Tanpa clipping kartu.** `.vm-kartu` menjadi `overflow: visible`; `.front-main` di-clip hanya selama panggung Kartu aktif agar efek dekoratif tidak menambah scroll, sementara kartu selalu berada di dalam batas aman `.front-main`.
2. **Formasi responsif.** Delapan kartu dihitung dari ruang aman viewport di bawah header, di atas footer, dan di samping panel kontrol; bounding box terotasi diperhitungkan; skala mengecil di layar sempit; `resize` menghitung ulang tableau hasil.
3. **Sinar satu layar penuh.** Sinar emas menjadi lapisan `position: fixed` `.kartu-screen-rays` di `.front-page`; `destroy()` membersihkan lapisan, kelas, dan listener.
4. **Guard:** `--choreo-version: 4`.
5. **Verifikasi:** 9 kartu utuh di 1920, 1440, 1280, 1024, 768, 390; tidak ada kartu di luar viewport/`.front-main`, tidak menabrak panel, tanpa scroll tambahan; 13 titik penerbangan bersih; alur nyata desktop dan mobile; reduced motion; 35 test lulus. Detail di [laporan verifikasi](../../verification.md) bagian 10.

---

## Addendum 2026-12-16 (lanjutan) — Roda Undian Satu Layar Penuh + UI/UX Antislop

Permintaan operator: Roda Undian juga satu layar penuh, UI/UX ditingkatkan, memakai skill antislop.

1. **Design Read:** panggung seremoni kampus hijau-emas, ENERGY 3 / RHYTHM 3 / MOTION 3; satu titik fokus roda, idle tenang, satu momen ekspresif penuh layar. Mode antislop: DURING (dipilih operator).
2. **Satu layar penuh:** panggung dihitung dari ruang aman header/panel/footer; roda 844 px pada 1920 (sebelumnya sekitar 420 px); sinar emas `fixed` satu layar; `.front-main` di-clip sementara agar efek tidak menambah scroll; roda/rail/plakat tidak pernah terpotong pada 1920–390.
3. **UI/UX:** rail "Roda Undian / Sisa n hadiah" dari state nyata; label `MOBIL` + `HADIAH 01..09`; 27 lampu marquee; wind-up; pointer mengunci; 3 cincin; 26 percikan; plakat bercrest dengan nama per kata; idle tanpa loop; loop ambien global dimatikan di halaman Roda; state sisa hadiah ditunda sampai reset; `destroy()` membersihkan overlay/kelas/observer.
4. **Durasi:** 3,6 detik antisipasi + 1,4 detik reveal; gerak selesai di bawah 5 detik sehingga tidak memerlukan kontrol pause.
5. **Guard:** `--choreo-version: 5`.
6. **Verifikasi:** enam viewport, 12 titik slow motion, 3 undian nyata desktop, 1 mobile, reduced motion, idle 0 animasi, pindah varian bersih, kontras dihitung; 35 test lulus. Detail dan Delivery Gate di [laporan verifikasi](../../verification.md) bagian 11.

---

## Addendum 2026-12-16 (lanjutan) — Koreografi Tiga Panggung

Menindaklanjuti umpan balik bahwa **Amplop Bersegel, Kartu Terpilih, dan Tipografi Kinetik** terasa monoton, ketiga panggung ditingkatkan tanpa mengubah backend, skema, kontrak varian, atau alur undian:

1. **Amplop Bersegel** menjadi ritual empat fase: kipas dirapatkan, dibuka lebar bergelombang dengan sapuan cahaya, disilang, lalu amplop terpilih terangkat. Saat reveal, segel lilin hijau pecah menjadi dua, flap membuka 3D, aura dan cincin meledak, surat naik sambil membuka lipatan, lalu crest, nama Unit Kerja per kata, dan hadiah muncul bertahap. Segel dan crest memakai motif baru `seal-rosette.svg`.
2. **Kartu Terpilih** menjadi urutan shuffle nyata: kipas menutup menjadi dek, terbelah dua paket, di-riffle saling menyilang, lalu membuka kembali. Kartu utama mengecil dan terangkat selama shuffle agar paket terlihat. Reveal berupa tumble 3D multi-sumbu dengan overshoot, cincin, percikan, lalu konten kartu tersusun per kata. Punggung kartu memakai ornamen foil `kartu-back.svg`.
3. **Tipografi Kinetik** menjadi poster tiga kata UNDIAN, FAKULTAS, MOBIL dengan cincin teks dan ticker. Antisipasi menggerakkan 18 huruf secara bertahap (menyebar, menyilang, kembali), memutar cincin, dan melintaskan ticker. Reveal mengeluarkan tiga kata ke arah berbeda, lalu menyusun hasil kata demi kata dengan garis emas dan hadiah.
4. **Motion direction:** panggung seremoni jarang dipicu, jadi gerak ekspresif diizinkan (2,6–2,9 detik antisipasi, 1,5–1,6 detik reveal). Tidak ada loop baru di ketiga panggung; gerak hanya saat aksi dan berhenti di hasil. Properti dominan `transform`/`opacity`/`clip-path`; reduced motion melewati seluruh koreografi.
5. **Aset:** dua SVG orisinal baru, tanpa font/teks/script/referensi eksternal. Test aset memeriksa keduanya.
6. **Verifikasi:** 35 test lulus; alur nyata ketiga varian diuji di DB tes termasuk nama Unit Kerja panjang; mobile 390×844, reduced motion, preview, dan 11 varian normal diperiksa. Detail ada di [laporan verifikasi](../../verification.md).

---

## Addendum 2026-12-16 — 11 Varian, Pilihan Admin, dan Lapisan Motion

Atas permintaan operator, amendemen ini **menggantikan** keputusan sebelumnya tentang jumlah varian dan cara pemilihannya:

1. **Roda Undian kembali sebagai varian ke-11** (`11 · Roda Undian`, kunci `roda`). Mekanismenya mempertahankan roda klasik: segmen MOBIL mengikuti sisa hadiah, penunjuk emas, hub bintang, putaran yang diperhalus dengan kurva akselerasi–deselerasi, dan plakat hasil sebelum modal. Sepuluh varian lain dipertahankan dengan urutan 01–10.
2. **Pilihan tampilan pindah ke panel admin.** Pemilih di footer dan parameter `?varian=` dihapus. Panel **Panggung Undian → Tampilan Layar Depan** (`/admin#tampilan`) menampilkan 11 kartu berikon SVG; operator memilih lalu **Simpan Tampilan**. Pilihan disimpan di `events.display_variant` melalui `setDisplayVariant` + audit `variant_set` dan boleh diubah saat draft/running/finished tanpa mereset acara. `GET /api/state` hanya menambah kunci `variant`; daftar opsi dan detail lain tetap di admin.
3. **Layar depan mengikuti pilihan admin secara otomatis.** Polling yang sudah ada mendeteksi perubahan kunci varian, memuat modul varian baru secara dinamis, memperbarui judul/CTA/status/footer, dan mengganti panggung dengan transisi tanpa reload. Saat operator sedang mengundi atau modal hasil terbuka, pergantian ditunda sampai aman.
4. **Mode pratinjau aman.** Tautan **Pratinjau** di kartu admin membuka `/?preview=<kunci>`. Halaman ini memakai data contoh, berlabel Mode pratinjau, dan tombol aksinya hanya menjalankan animasi demo; **tidak pernah memanggil `POST /api/spin`**, sehingga aman dipakai kapan saja. Data acara sungguhan tidak ditampilkan.
5. **Lapisan UI/motion baru.** Layar boot, ornamen orbit SVG (`public/img/stage-orbit.svg`), 11 ikon varian (`public/img/variants/*.svg`), status pill header, indikator tampilan aktif di footer, tombol dengan spinner/sheen, modal hasil bertahap dengan aura orbit, serta motion ambien dan easing pegas pada mekanisme tiap varian. Semua tetap memakai Web Animations API, Canvas 2D, CSS, dan SVG lokal; `prefers-reduced-motion` mematikan animasi panjang, orbit, dan motion ambien.
6. **Skema/DB:** kolom `events.display_variant VARCHAR(24) NOT NULL DEFAULT 'bola'` ditambahkan lewat `database/migrations/002-display-variant.sql`; default tetap Kocok Bola. Tidak ada perubahan struktur lain.
7. **Kontrak varian tidak berubah:** `setState`, `anticipate`, `reveal`, `reset`, `refresh`; `roda.js` menambah `destroy` opsional untuk menghentikan loop/observer saat varian diganti. Hasil resmi tetap di modal dan ringkasan bersama.

Verifikasi lengkap ada di [laporan verifikasi](../../verification.md).
