# Laporan Verifikasi - Undian Hadiah UNJANI

- Tanggal: 2026-12-16
- Lingkungan: Windows, Node.js `v25.8.1`, npm `11.21.0`, MariaDB `10.4.32` (XAMPP), Chromium headless via `playwright-cli` (`HeadlessChrome/159`)
- Amendemen yang diverifikasi: **11 varian panggung undian** (termasuk **11 Roda Undian**), **pilihan tampilan di panel admin** yang tersimpan di server, **mode pratinjau aman**, **lapisan UI/motion baru** (boot screen, ornamen orbit SVG, ikon varian SVG, transisi antarvarian, modal bertahap, motion ambien, reduced motion), **koreografi baru untuk Amplop Bersegel, Kartu Terpilih, dan Tipografi Kinetik** beserta motif SVG segel dan punggung kartu, **koreografi Kartu Terpilih versi mewah** (kocok, sebar, berhenti saat hadiah), **panggung Kartu satu layar penuh tanpa kartu terpotong**, **Roda Undian satu layar penuh dengan UI/UX antislop**, **evaluasi dan perbaikan halaman utama dengan antislop**, **Kartu Terpilih: tumpuk, melebar, kocok saling timpa, berterbangan, satu kartu terpilih dan terbuka**, **penghapusan blok status tampilan di footer layar depan**, lalu **penghapusan status "Acara berlangsung" di header**, lalu **penggantian nama menjadi Undian Hadiah UNJANI, footer ©, dan logo tanpa card**, lalu **efek suara Roda/Kartu dan panel ringkas "Undian ke-1 dari 9" dengan nama fakultas di bawahnya**, lalu **Unit Kerja giliran berikutnya di panel (nextUnit) dan sinkronisasi nomor dengan titik progres**, lalu **logo UNJANI di result card menggantikan medali bintang**, lalu **deploy produksi ke server 72 di `lucky.unjani.ac.id`**, lalu **pembatasan akses `lucky.unjani.ac.id` hanya dari IP UNJANI**, lalu **Roda Undian Lambat 35 detik dengan tombol Jeda dan fanfare hasil untuk semua varian**, lalu **Kartu Terpilih 10 detik dengan lima lintasan kocok dan Jeda animasi**, lalu **Rebrand Undian Kendaraan Dinas UNJANI, HADIAH 0X di kartu hasil, dan logo UNJANI di pusat Roda**, lalu **penghapusan status sibuk Roda Lambat dan tombol Jeda animasi**, lalu **desain ulang kartu hasil: MOBIL + tahun sebagai informasi utama, fakultas kecil di bawah**, lalu **jarum Roda berlogo UNJANI dan gerak realistis mengikuti kecepatan roda**, lalu **penghapusan nama Unit Kerja giliran berikutnya dari panel (roundFaculty)**, lalu **urutan A-Z berdasarkan nama fakultas/Unit Kerja**, lalu **penghapusan plakat panggung Roda (roda-plaque)**, lalu **penghapusan judul rail Roda Undian Lambat dari panggung**, lalu **pengembalian nama fakultas giliran berikutnya di panel (roundFaculty)**
- Aplikasi utama: satu proses Express di `127.0.0.1:3000`, database pengembangan `unjani_undian`
- Verifikasi varian memakai database tes terpisah `unjani_undian_test` dan server sementara di `127.0.0.1:3001` (amendemen 11 varian) serta salinan kerja di `127.0.0.1:3005` (amendemen koreografi dan evaluasi halaman utama); database pengembangan tidak direset dan tidak di-spin oleh verifikasi.

## 1. Test Otomatis

```
npm test
──────── 35 tests, 35 pass, 0 fail

npm audit --omit=dev
found 0 vulnerabilities
```

Cakupan baru/terubah:

- `setDisplayVariant` menerima id maupun kunci 11 varian, menolak nilai tak dikenal (`INVALID_VARIANT`), menyimpan `events.display_variant`, mencatat audit `variant_set`, dan mempertahankan pilihan melewati start → spin → reset.
- `getAdminPageData` mengirim `displayVariant`, `activeVariant`, dan `variantOptions` (11 opsi berurutan 01–11); `getPublicState` menambah kunci `variant` tanpa membocorkan detail lain.
- Route `POST /admin/settings/variant` diuji lewat HTTP: wajib CSRF, validasi nilai, redirect `#tampilan`, flash sukses/gagal, dan perubahan pada `GET /api/state`.
- Test aset front membaca `index.html`, `style.css`, `variants.css`, `js/front.js`, `js/confetti.js`, dan **seluruh 13 modul** di `public/js/variants/` (11 varian + metadata + helper), serta memastikan 11 ikon varian, `stage-orbit.svg`, dua motif baru (`seal-rosette.svg`, `kartu-back.svg`), font self-hosted, dan logo tersaji.
- Motif SVG baru diperiksa bebas `<script>`, `<foreignObject>`, `<image>`, atau referensi `http(s)` eksternal.
- Test aset tetap memastikan tidak ada Nama peserta, nama Unit Kerja, tahun hadiah (`Mobil 2023`/`Mobil 2026`), atau URL CDN di aset front; string data contoh pratinjau (`Fakultas Contoh`/`Mobil Contoh`) tidak memakai data acara.
- Cakupan sebelumnya tetap lulus: urutan A–Z berbasis Nama, prewinner, transaksi spin, anti-double-spin, undo/reset, admin, CSRF, CSV, dan audit log.

Verifikasi tambahan:

- Pemeriksaan sintaks seluruh file JavaScript di `src/`, `routes/`, `scripts/`, `tests/`, dan `public/js/` (termasuk 11 modul varian) — lihat bagian 4.
- `npm audit --omit=dev` → 0 vulnerability.
- Migrasi `002-display-variant.sql` diterapkan ke database pengembangan dengan memeriksa kolom terlebih dahulu (idempoten untuk kolom yang sudah ada); event dan 9 hasil yang ada tetap utuh.

## 2. Uji Browser (Chromium)

### 2.1 Sebelas varian dan mode pratinjau

- **Pratinjau penuh (11 varian):** `/?preview=<kunci>` dibuka untuk seluruh 11 varian di `1920×1080`; masing-masing menjalankan `anticipate` → `reveal` → modal contoh → tombol **Tutup Pratinjau** → reset. Semua berhasil, **0 error JavaScript**, fokus modal di `#resultContinue`, fokus setelah tutup kembali ke `#spinButton`. Mode pratinjau tidak memanggil `POST /api/spin` dan state acara tes tidak berubah.
- **Normal (11 varian):** pilihan diubah berurutan lewat form admin untuk seluruh 11 varian, lalu `/` dimuat ulang. Semua menampilkan modul yang benar, tombol aksi sesuai varian, status "Acara berlangsung", footer **Tampilan aktif**, `scrollWidth = 1920`, `scrollHeight = 1080`, dan **0 console error**. Bukti gabungan: [11-varian.png](screenshots/11-varian.png).
- Ikon varian tampil di footer, kartu admin, badge aktif, dan halaman pratinjau; `roda.svg` dan `stage-orbit.svg` tersaji status 200. Ornamen orbit tampil di belakang panggung dan sebagai aura modal hasil.
- **Roda Undian:** segmen mengikuti sisa hadiah (9 saat mulai), penunjuk emas dan hub bintang sejajar dengan kanvas, putaran memakai kurva akselerasi–deselerasi mulus, plakat hasil muncul, dan modal menampilkan Unit Kerja + hadiah. Diuji lewat pratinjau dan undian nyata.

### 2.2 Alur undian nyata, auto-switch, dan konflik

1. **Auto-switch admin:** halaman depan normal dibuka (Roda Undian). Admin menyimpan **02 Papan Putar**; pada polling berikutnya panggung berganti ke `vm-papan`, judul, CTA, status, footer, dan modul dimuat ulang **tanpa reload** (penanda `window` tetap ada). Admin lalu menyimpan **11 Roda Undian**; panggung berganti kembali ke `vm-roda`. Tidak ada error.
2. **Undian nyata:** Roda Undian diputar di desktop (`Undian ke-1 selesai`) dan mobile (`Undian ke-2 selesai`); `POST /api/spin` mengembalikan Unit Kerja + hadiah, modal benar, fokus benar, progres dan sisa hadiah berkurang, dan state tes menjadi `drawn: 2`. Bukti modal: [modal-hasil-desktop.png](screenshots/modal-hasil-desktop.png), [modal-hasil-mobile.png](screenshots/modal-hasil-mobile.png).
3. **State basi (409):** setelah satu tab memuat state `drawn: 2`, tab lain melakukan spin lebih dulu (`drawn: 3`). Tab pertama lalu menekan tombol; panggung beranimasi, server menolak dengan 409, toast *"Status undian sudah berubah. Layar ini sudah disinkronkan."* tampil, panggung di-reset, tombol aktif kembali, fokus kembali ke `#spinButton`, dan tampilan tersinkron ke `Undian ke-4` / sisa 6. Log jaringan 409 memang diharapkan; tidak ada error JavaScript.
4. **Akhir acara:** halaman pengembangan yang berstatus `finished` menampilkan ringkasan 9 pemenang (Unit Kerja + hadiah, tanpa Nama), header **Acara selesai**, footer tampilan aktif, dan tombol undian tersembunyi. Bukti: [ringkasan-desktop.png](screenshots/ringkasan-desktop.png), [ringkasan-mobile.png](screenshots/ringkasan-mobile.png).
5. **Kebocoran data:** di seluruh varian, modal pratinjau/normal, ringkasan, dan DOM, Nama peserta fixture tidak ditemukan. `GET /api/state` hanya mengirim `{status, drawn, total, runId, variant}`.

### 2.3 Admin

- Login admin dan panel **Tampilan Layar Depan** (`#tampilan`) diuji di `1440×1100`: 11 kartu tampil, 11 ikon termuat, kartu aktif bertanda centang, tautan pratinjau mengarah ke `/?preview=<kunci>`, dan pilihan radio memakai label sehingga dapat diklik.
- Menyimpan **11 Roda Undian** menampilkan flash *"Tampilan layar depan disimpan: 11 Roda Undian."*, badge aktif berubah menjadi **11 · Roda Undian**, kartu terpilih berganti, dan `GET /api/state` mengembalikan `variant: "roda"`. Bukti panel: [admin-tampilan.png](screenshots/admin-tampilan.png).
- Mode pratinjau dari tautan admin membuka halaman dengan pill **Mode pratinjau**, label footer **Pratinjau**, tautan **Kembali ke tampilan acara**, dan data contoh.

### 2.4 Mobile, reduced motion, dan UI

- **Mobile 390×844:** seluruh 11 varian dimuat dalam mode pratinjau; `scrollWidth = 390` (tanpa overflow horizontal), tombol aksi 316×60 px, panel 358 px, dan tinggi halaman 938–1116 px. Overflow orbit yang sempat terdeteksi saat pengujian awal diperbaiki dengan `overflow-x: clip` pada area utama.
- Modal mobile: `367×379 px` di dalam viewport (nama Unit Kerja panjang dua baris: `367×407 px`); tombol 321×56 px; tidak ada overflow horizontal. Bukti: [modal-hasil-mobile.png](screenshots/modal-hasil-mobile.png).
- **Reduced motion:** dengan `prefers-reduced-motion: reduce`, Roda Undian melewati animasi panjang; modal muncul ±325 ms setelah klik. Animasi pointer, hub, plakat, orbit panggung, dan orbit boot terdeteksi `none`; boot screen, tombol, dan modal tetap berfungsi.
- **Boot screen:** semua halaman menunggu state dan font lalu memudar; tidak ada flash konten tanpa gaya. Status pill header berubah sesuai state (`Belum dimulai`/`Acara berlangsung`/`Acara selesai`/`Mode pratinjau`).
- **Fokus & aksesibilitas:** modal memakai `<dialog>` native, `aria-modal`, `aria-labelledby`/`aria-describedby`; Escape dicegah; fokus awal di tombol lanjut; status memakai `role="status"`/`aria-live`; panggung `aria-hidden` dan dijelaskan judul tersembunyi; tombol memiliki `aria-busy` saat sibuk.
- **Kontras:** pasangan warna utama tidak berubah: teks `#0B2A1C` pada `#FFFFFF` 15,42:1; muted `#4F6357` pada `#FFFFFF` 6,45:1; emas `#8A6500` pada `#FFFFFF` 5,33:1; hijau `#127342` pada `#FFFFFF` 5,90:1; teks tombol `#052416` pada `#F5C518` 10,14:1. Elemen baru memakai palet yang sama di atas latar putih/permukaan terang.

## 3. Checklist UX

- [x] Sebelas varian panggung dengan mekanisme berbeda; Roda Undian kembali tersedia sebagai varian ke-11 dan mempertahankan perilaku roda klasik.
- [x] Pilihan tampilan dilakukan di panel admin, tersimpan di server, disertai badge aktif, deskripsi, ikon SVG, dan tautan pratinjau.
- [x] Layar depan mengikuti pilihan admin secara otomatis tanpa reload; tidak ada pemilih tampilan di footer publik.
- [x] Mode pratinjau aman: tidak memanggil undian nyata, data contoh, berlabel jelas, bisa dipakai kapan saja.
- [x] Latar putih, aksen hijau–emas, logo resmi, font self-hosted, tanpa CDN.
- [x] Motion lebih fluid: boot screen, orbit SVG, transisi panggung, tombol spinner/sheen, modal bertahap, plakat/overlay dengan easing pegas, motion ambien halus, dan transisi antarvarian.
- [x] Target sentuh minimal 44×44 px; tombol utama 60 px; fokus keyboard terlihat.
- [x] `prefers-reduced-motion` melewati animasi panjang, orbit, dan konfeti; tombol tetap berfungsi.
- [x] Responsif 390–1920 px; tidak ada scroll horizontal; ringkasan mobile satu kolom; modal mobile muat.
- [x] Hasil publik selalu Unit Kerja + hadiah; Nama peserta tidak ditampilkan dan tidak dikirim ke front.
- [x] Tombol dinonaktifkan dan `aria-busy` selama animasi; tombol aktif kembali setelah selesai, konflik, atau reset.

## 4. Pemeriksaan Teknis Tambahan

- `node --check` untuk seluruh file JS aplikasi dan test (termasuk `roda.js`) — lulus.
- Seluruh 11 SVG varian dan `stage-orbit.svg` tidak memuat script, event handler, atau referensi jaringan eksternal (`xmlns` standar dikecualikan); viewBox ikon `96×96`, orbit `760×760`.
- CSP tetap self-only; font, logo, ikon, orbit, dan skrip berasal dari origin sendiri. Tidak ada `localStorage`/`sessionStorage`.
- Database pengembangan: kolom `events.display_variant` ditambahkan lewat migrasi 002; event tetap `finished`, `run_no = 3`, 9 undian, `display_variant = 'bola'`. Tidak ada reset/spin pada database pengembangan.

## 5. Yang Belum Diverifikasi

- Deploy nyata ke CentOS/AApanel, Nginx, dan HTTPS.
- Node.js 20 LTS secara langsung; runtime yang diuji Node 25.8.1. MySQL 8 belum dijalankan langsung (lokal MariaDB 10.4).
- Firefox/Safari/Edge; motion, `<dialog>`, Canvas 2D, dan `backdrop-filter` diuji di Chromium.
- Dua perangkat fisik terpisah (admin dan proyektor); auto-switch dan 409 diuji dengan beberapa tab pada server yang sama.
- Uji beban atau beberapa proses Node; rancangan tetap satu proses dan satu event.
- Putaran penuh 9 undian untuk setiap varian pada alur normal; alur penuh 9 undian diuji di test otomatis, sedangkan browser menguji seluruh 11 varian lewat pratinjau penuh, 11 varian idle normal, satu undian nyata Roda Undian di desktop/mobile, auto-switch, 409, dan ringkasan akhir.
- Uji visual ulang undo/reset/CRUD/CSV di browser setelah amendemen ini; alur tersebut tidak diubah dan tetap dicakup test otomatis.

## 6. Keadaan Lokal Setelah Verifikasi

- Database pengembangan `unjani_undian` **tidak direset, tidak di-spin, dan tidak diubah** oleh amendemen koreografi; semua fixture dan undian uji memakai `unjani_undian_test`.
- Saat pemeriksaan akhir, event pengembangan sedang berjalan: `status = running`, `runId = 9`, `drawn = 0/9`, `display_variant = 'kartu'`, `nextUnit = 'Fakultas Ilmu Sosial dan Ilmu Politik'`. Data operator (peserta, prewinner, akun admin, hasil yang sudah ada) dipertahankan. Server di-restart sekali untuk bagian 18; state sebelum dan sesudah restart sama, dan sesi admin di memori berakhir sehingga admin perlu login ulang. Bagian 19 hanya mengubah aset statis tanpa restart.
- Server live `http://127.0.0.1:3000` **tidak di-restart** karena event operator sedang berjalan. Aset statis baru (JS varian, CSS, motif SVG, gambar dokumentasi) disalin ke folder live; halaman yang dimuat ulang akan memakai koreografi dan UI baru, dan tab lama memuat ulang otomatis lewat guard bila beralih varian. Sesi admin operator tetap hidup. Penanda guard terbaru adalah `--choreo-version: 16` (lihat bagian 24).
- Deskripsi kartu admin untuk tiga varian diambil dari modul `variants/index.js` yang sudah di-cache proses Node; teks deskripsi baru tampil setelah restart berikutnya, sedangkan animasi barunya sudah aktif tanpa restart. `setDisplayVariant`, kunci varian, dan API tidak berubah.
- Server sementara port `3001` dan `3005` sudah dihentikan; database tes `unjani_undian_test` tetap terpisah. Fixture, salinan kerja, skrip browser sementara, dan berkas pratinjau di `tmp/` sudah dibersihkan sebelum commit.

## 7. Bukti Visual

- [Pratinjau 11 varian](screenshots/11-varian.png)
- [Storyboard koreografi tiga panggung](screenshots/koreografi-tiga-varian.png)
- [Panel Tampilan Layar Depan di admin](screenshots/admin-tampilan.png)
- [Lembar aset ikon SVG dan ornamen orbit](screenshots/ikon-varian.png)
- [Amplop Bersegel](screenshots/amplop-bersegel.png) · [Kartu Terpilih](screenshots/kartu-terpilih.png) · [Tipografi Kinetik](screenshots/tipografi-kinetik.png)
- [Modal hasil desktop](screenshots/modal-hasil-desktop.png)
- [Modal hasil mobile](screenshots/modal-hasil-mobile.png)
- [Ringkasan desktop](screenshots/ringkasan-desktop.png)
- [Ringkasan mobile](screenshots/ringkasan-mobile.png)

## 8. Amendemen Lanjutan 2026-12-16: Koreografi Amplop, Kartu, Tipografi

### 8.1 Arah motion

- **Design Read:** panggung seremoni undian kampus untuk penonton proyektor, gaya institusional hijau-emas; dial **ENERGY 3 / RHYTHM 3 / MOTION 3**. Tiap undian jarang dan disengaja, jadi koreografi ekspresif adalah tujuannya.
- **Weighting:** primer Jhey Tompkins (eksperimen CSS/WAAPI), sekunder Jakub Krehel (polish produksi), frequency gate Emil Kowalski. Waktu antisipasi 2,6–2,9 detik dan reveal 1,5–1,6 detik; semuanya dipicu tombol operator.
- **Tanpa loop baru:** tiga panggung kembali tenang di keadaan idle dan hasil. Gerak hanya berjalan selama aksi; tidak ada pulsa, float, atau loop baru di ketiganya. Reduced motion melewati seluruh koreografi.
- **Properti:** dominan `transform`, `opacity`, `clip-path`, dengan `filter` terbatas pada transisi redup amplop dan sheen tipis. Tidak ada animasi layout.
- **Skill motion:** pencarian `find-skills` menemukan dan memasang `animation-vocabulary`, `animation-performance`, dan `design-motion-principles`; prinsip frequency gate, transform/opacity, dan accessibility dipakai untuk koreografi ini.

### 8.2 Koreografi yang diverifikasi

- **Amplop Bersegel** (`amplop.js`): 2,9 detik antisipasi dengan empat fase (rapatkan kipas, buka lebar bergelombang, silang, kembali), sapuan cahaya, goyangan segel, dan amplop terpilih terangkat. Reveal 1,6 detik: segel lilin hijau pecah menjadi dua (clip-path zigzag), glyph rosette memudar, flap membuka 3D, aura dan dua cincin meledak, surat naik sambil membuka lipatan, lalu crest, nama Unit Kerja per kata, hadiah, dan sheen muncul bertahap. Segel hijau dan crest memakai `seal-rosette.svg`.
- **Kartu Terpilih** (`kartu.js`, versi awal; digantikan versi mewah di bagian 9): 2,7 detik antisipasi dengan lima fase (tutup dek, belah dua paket, riffle menyilang, kumpul, buka kipas), kartu utama mengecil dan terangkat agar paket terlihat, lalu sheen. Reveal 1,5 detik: kartu berputar 3D dengan tumble `rotateY` 102° → 198° → 177° → 180° plus `rotateZ`/`rotateX`, cincin dan percikan, lalu crest, kicker, nama Unit Kerja per kata, garis emas, hadiah, footer, dan sheen. Punggung kartu memakai ornamen `kartu-back.svg`.
- **Tipografi Kinetik** (`tipografi.js`): poster tiga kata UNDIAN, FAKULTAS, MOBIL dengan cincin teks dan ticker. Antisipasi 2,6 detik: 18 huruf menyebar, menyilang, dan kembali dalam gelombang bertahap; cincin berputar; ticker melintas. Reveal 1,5 detik: tiga kata keluar ke arah berbeda, ticker melintas balik, cincin berputar, lalu hasil tersusun: crest, kicker, nama Unit Kerja per kata (mask), garis emas, dan hadiah.
- **Aset:** `public/img/motifs/seal-rosette.svg` (96×96, 5,9 KB) dan `public/img/motifs/kartu-back.svg` (320×470, 13,2 KB), keduanya SVG lokal tanpa `<text>`, font, script, atau referensi eksternal.

### 8.3 Verifikasi browser

- **Alur nyata (DB tes, server 3005):** tiga undian nyata pada event tes `running`: Amplop Bersegel (`Undian ke-1`, Fakultas Kedokteran / Mobil 2023, 4,95 detik), Kartu Terpilih (`Undian ke-2`, Fakultas Kedokteran Gigi / Mobil 2026, 4,92 detik), Tipografi Kinetik (`Undian ke-3`, Fakultas Ilmu Sosial dan Ilmu Politik / Mobil 2026, 4,40 detik). Semua: modal benar, fokus di `#resultContinue`, fokus kembali ke `#spinButton` setelah **Lanjut**, state `drawn` 1 → 2 → 3, sisa hadiah 8 → 7 → 6, **0 error JavaScript**, tanpa overflow horizontal. Bukti: [storyboard](screenshots/koreografi-tiga-varian.png), [Amplop](screenshots/amplop-bersegel.png), [Kartu](screenshots/kartu-terpilih.png), [Tipografi](screenshots/tipografi-kinetik.png).
- **Teks panjang:** `Fakultas Ilmu Sosial dan Ilmu Politik` diuji di ketiga panggung pada 1920×1080 dan 390×844. Nama dan hadiah muat di amplop (2 baris), kartu (3 baris), dan tipografi (2 baris); `scrollWidth = 390` pada mobile, tanpa overflow halaman.
- **Reduced motion:** pada ketiga varian (versi awal; Kartu diuji ulang di bagian 9), modal muncul 252–498 ms setelah klik, animasi berjalan 0, keadaan akhir benar (amplop terbuka, kartu terbalik, tipografi menampilkan hasil), fokus modal benar, **0 error**.
- **Preview:** fase aksi ketiga varian direkam dalam slow motion (CDP playback 0,25×) dan frame jeda untuk memeriksa urutan; tidak ada error. 11 varian mode normal dimuat ulang di 1920×1080; semuanya `overflowX = false`. Contact sheet diperbarui: [11-varian.png](screenshots/11-varian.png).
- **Admin:** 11 kartu dengan ikon termuat, deskripsi baru untuk tiga varian tampil di server tes, tata letak `#tampilan` tidak berubah; tangkapan diperbarui: [admin-tampilan.png](screenshots/admin-tampilan.png).
- **Guard halaman lama:** dengan penanda `--choreo-version` dipaksa kembali ke versi lama, pemanggilan modul baru memicu reload otomatis; setelah reload halaman memuat CSS baru (`--choreo-version: 2`) dan panggung `vm-amplop` tampil normal. Ini mencegah mode campuran CSS lama + JS baru pada tab operator yang sudah terbuka.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan diulang di tree live setelah deploy; `npm audit --omit=dev` 0 vulnerability; `node --check` seluruh file JS lulus.

### 8.4 Catatan deployment

- Perubahan hanya pada aset front, CSS, modul varian, test, dan dokumentasi. **Backend dan skema database tidak berubah**, jadi server live tidak perlu di-restart.
- Server live `http://127.0.0.1:3000` sengaja tidak di-restart saat event operator sedang berjalan; file statis baru langsung tersaji untuk halaman yang dimuat ulang. Deskripsi kartu admin untuk tiga varian berasal dari modul yang di-cache server, jadi teks deskripsi barunya akan tampil setelah server di-restart berikutnya; animasi barunya sudah aktif tanpa restart.
- Tab layar depan yang sudah terbuka sebelum deploy tidak perlu di-refresh paksa: saat operator memilih salah satu dari tiga varian baru, guard `--choreo-version` memuat ulang halaman sekali agar CSS dan JS baru sinkron. Tab yang tetap di varian lama (mis. Roda Undian) tidak terpengaruh.

## 9. Amendemen 2026-12-16: Kartu Terpilih Versi Mewah

Menggantikan koreografi dan angka Kartu Terpilih pada bagian 8.2 dan 8.3. Permintaan operator: kartu dikocok, lalu bertebaran, dan berhenti saat hadiah muncul; animasi dibuat semewah mungkin.

### 9.1 Arah motion

- **Design Read tetap:** panggung seremoni undian kampus hijau-emas di proyektor. Kartu Terpilih kini menjadi panggung paling megah; kepadatan, skala gerak, dan lapisan visual dinaikkan, bukan menambah loop atau efek acak.
- **Urutan yang diminta:** kocok → sebar → berhenti saat hadiah. Idle tetap tenang; semua gerak dipicu tombol dan berakhir di tableau statis. Tidak ada loop baru.
- **Durasi:** antisipasi 3,3 detik, reveal 1,9 detik. Total undian nyata terukur 5,9–6,2 detik di desktop.
- **Lapisan:** 8 kartu belakang terbang dalam satu gelombang dengan putaran 3D penuh ke formasi sayap; kartu utama hover di tengah. Reveal: kartu utama berputar 540° dua lapis dengan tumble `rotateZ`/`rotateX` dan overshoot; 3 cincin emas, sinar matahari `conic-gradient` dengan mask, 22 percikan, aura, sheen, lalu konten kartu tersusun per kata. Kartu belakang menyelesaikan ayunan terakhir dan berhenti sekitar 0,84 durasi reveal, tepat saat kartu hadiah mendarat.
- **Properti:** hanya `transform`, `opacity`, dan `clip-path`/gradien statis; tidak ada animasi layout. `prefers-reduced-motion` melewati seluruh koreografi dan mematikan transisi CSS di `.front-v2`.

### 9.2 Perubahan teknis

- `public/js/variants/kartu.js`: pose dasar, pose sebar (`SCATTER_POSES`), dan pose istirahat (`REST_POSES`) untuk 8 kartu; keyframe WAAPI untuk kocok, riffle, lempar, sebar, flip 540°, konten, cincin, sinar, percikan; state `is-shuffled`/`is-revealed`/`is-flipped`; pose akhir di-inline agar tahan terhadap pembatalan animasi dan reset.
- `public/variants.css`: `.kartu-rays`, aturan opacity kartu belakang (0,84 saat sebar, 0,66 saat hasil), ring ke-3, dan blok reduced-motion yang mematikan seluruh animasi/transisi di layar depan (memperbaiki transisi 0,01 ms yang sempat tertahan di Chromium saat kelas akhir ditambahkan bersamaan dengan modal).
- `public/js/variants/index.js`: deskripsi, status, dan timing Kartu Terpilih.
- Penanda guard CSS dinaikkan ke `--choreo-version: 3`; modul Amplop, Kartu, dan Tipografi memuat ulang halaman lama yang masih memegang CSS versi 1 atau 2.
- Tidak ada perubahan backend, API, database, atau skema.

### 9.3 Verifikasi

- **Alur nyata (DB tes, server 3005):** tiga undian Kartu Terpilih berturut-turut: `Fakultas Kedokteran` / Mobil 2023 (5,94 dtk), `Fakultas Kedokteran Gigi` / Mobil 2026 (5,93 dtk), `Fakultas Ilmu Sosial dan Ilmu Politik` / Mobil 2026 (6,18 dtk). Semua: 8 kartu belakang terlihat dalam formasi, kartu hadiah terbuka, konten dan footer muat, modal benar, fokus `resultContinue` lalu kembali ke `spinButton`, state `drawn` 1 → 2 → 3, **0 error JavaScript**, tanpa overflow horizontal. Bukti: [kartu-koreografi.png](screenshots/kartu-koreografi.png), [kartu-terpilih.png](screenshots/kartu-terpilih.png).
- **Mobile 390×844:** alur preview normal selesai, 0 error, tanpa overflow (`scrollWidth = 390`); nama panjang tiga baris muat di kartu 229×337, hadiah dan footer tetap di dalam kartu.
- **Reduced motion:** animasi berjalan 0, `flipper` berada di matriks akhir `rotateY(180°)` (visual setara 540°), sinar pada opacity 0,62, delapan pose istirahat terpasang, modal fokus benar, 0 error; keadaan akhir juga diperiksa lewat screenshot.
- **Guard CSS:** penanda versi 3 tersaji; pada deploy, tab yang masih memakai CSS versi 2 akan memuat ulang otomatis saat modul Kartu baru dimuat.
- **Live preview (port 3000, tanpa menyentuh acara):** `--choreo-version: 3`, satu putaran preview selesai 6,28 dtk, 8 kartu belakang dalam formasi, sinar 0,62, tanpa overflow, 0 error; guard diuji dengan menurunkan penanda ke versi 2 lalu memuat modul baru, halaman reload otomatis dan kembali dengan penanda 3 serta panggung `vm-kartu`.
- **Test & audit:** `npm test` 35/35 lulus di salinan kerja dan diulang di tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` 30 file lulus.
- **Visual:** storyboard Kartu Terpilih diperbarui dengan 8 fase (kocok, riffle, lempar, sebar, formasi, putar, mendarat, hasil); baris Kartu pada storyboard tiga panggung, hero `kartu-terpilih.png`, dan `admin-tampilan.png` diperbarui. `11-varian.png` tetap valid karena idle kartu tidak berubah.

### 9.4 Deployment

- Hanya aset front, CSS, metadata varian, dokumentasi, dan gambar yang berubah. Server live tidak di-restart; event operator tetap berjalan.
- Tab lama yang masih memakai CSS sebelum penanda versi 3 akan reload otomatis saat beralih ke Kartu; tab yang sedang di varian lain tidak terpengaruh. Deskripsi kartu admin yang baru tampil setelah restart server berikutnya.

## 10. Amendemen 2026-12-16: Kartu Satu Layar Penuh, Tidak Terpotong

Menggantikan detail guard dan tata letak Kartu pada bagian 9. Permintaan operator: animasi boleh menutupi seluruh layar, asalkan kartu tidak terpotong.

### 10.1 Keputusan tata letak

- **Panggung tidak lagi memotong kartu.** `.vm-kartu` memakai `overflow: visible`. Selama panggung Kartu aktif, `.front-main` memakai `overflow: clip` agar efek dekoratif (cincin, percikan) tidak menambah scroll halaman; kartu sendiri selalu ditempatkan di dalam batas aman `.front-main`, sehingga tidak ikut terpotong.
- **Formasi responsif.** Posisi 8 kartu dihitung ulang setiap antisipasi dari ruang aman layar: di bawah header, di atas footer, di kiri-kanan panel kontrol, dan di dalam viewport. Setiap kartu dihitung bounding box terotasi + skalanya; skala diperkecil bila ruang sempit. Slots memiliki komponen `u` (keluar ke samping) dan `v` (naik/turun), sehingga di desktop formasi melebar satu layar dan di ponsel kartu membentuk halo utuh di sekitar kartu pilihan.
- **Sinar satu layar penuh.** Sinar emas dipindahkan dari dalam panggung ke `.kartu-screen-rays`, lapisan `position: fixed; inset: -14vmax` yang ditambahkan ke `.front-page` di belakang konten. Sinar menutupi seluruh layar tanpa menambah `scrollHeight`. `destroy()` menghapus lapisan ini, kelas `is-kartu-stage`, dan listener resize saat varian diganti.
- **Tidak menabrak panel.** Kartu tidak pernah menimpa panel kontrol pada semua viewport yang diuji; panel tetap terbaca dan dapat diklik. Header dan footer tetap bersih.
- **Resize.** Saat tableau hasil aktif dan viewport berubah, posisi istirahat dihitung ulang dan diterapkan ulang.
- **Guard:** penanda dinaikkan ke `--choreo-version: 4`; halaman lama dengan CSS versi 1–3 memuat ulang otomatis saat modul Kartu baru dimuat.

### 10.2 Verifikasi

- **Enam viewport final (9 kartu):** 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024, dan 390×844. Semua: **0 kartu di luar viewport**, **0 kartu di luar `.front-main`**, **0% tumpang tindih dengan panel**, `scrollWidth = lebar viewport`. Tinggi scroll sama dengan tinggi konten dasar (1080 pada 1920; 1171 pada 768 karena panel di bawah; 1116 pada 390).
- **Penerbangan Kartu (slow motion 0,25×):** 13 titik sampel dari 600 ms antisipasi sampai 1900 ms reveal. Semua: **0 kartu terpotong viewport atau `.front-main`**, `scrollHeight` tetap 1080, satu lapisan sinar, 0 error. Sinar: 0 → 0,72 → 0,48 saat sebar, lalu 0,99 → 0,62 saat reveal.
- **Alur nyata desktop (DB tes):** tiga undian: `Fakultas Kedokteran` / Mobil 2023 (6,23 dtk), `Fakultas Kedokteran Gigi` / Mobil 2026 (5,76 dtk), `Fakultas Ilmu Sosial dan Ilmu Politik` / Mobil 2026 (6,35 dtk). Semua: 9 kartu, 0 terpotong, 0 menabrak panel, konten panjang dan footer muat, `scrollHeight = 1080`, fokus modal lalu `spinButton`, 0 error. Hero diperbarui: [kartu-terpilih.png](screenshots/kartu-terpilih.png); storyboard satu layar: [kartu-koreografi.png](screenshots/kartu-koreografi.png).
- **Mobile nyata 390×844:** klik tombol menggeser halaman ke `scrollY = 56`; stage berada di `top = 45`. Selama dan sesudah animasi: 9 kartu, **0 di luar viewport**, 0 di luar `.front-main`, 0 menabrak panel, tanpa overflow horizontal, 5,97 dtk, 0 error. Kartu tampil sebagai halo utuh mengelilingi kartu pilihan.
- **Reduced motion:** modal muncul 224 ms; animasi berjalan 0; flipper pada matriks akhir `rotateY(180°)`; sinar 0,62; satu lapisan sinar; fokus benar; 0 error.
- **Live preview (port 3000, tanpa menyentuh acara):** penanda 4; satu putaran selesai 6,21 dtk; 9 kartu; 0 di luar viewport, 0 di luar `.front-main`, 0 menabrak panel; `scrollHeight = 1080`; sinar 0,62; satu lapisan; `overflow: visible`; kelas `is-kartu-stage` aktif. Guard diuji dengan menurunkan penanda ke versi 3 lalu memuat modul baru: halaman reload otomatis, kembali dengan penanda 4, satu lapisan sinar, dan kelas panggung. 0 error.
- **Dokumentasi:** `kartu-koreografi.png` dan baris Kartu pada `koreografi-tiga-varian.png` dibuat ulang dari tangkapan satu layar penuh tanpa crop yang memotong kartu. `11-varian.png` tetap valid karena idle tidak berubah; `admin-tampilan.png` tetap.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan diulang di tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` 30 file lulus.

### 10.3 Deployment

- Hanya `public/js/variants/kartu.js`, `public/js/variants/_shared.js` (guard 4), `public/variants.css`, dokumentasi, dan gambar yang berubah. Tidak ada perubahan backend, API, database, atau skema.
- Server live tidak di-restart; event operator tetap berjalan. Tab lama memuat ulang otomatis sekali lewat guard saat beralih ke Kartu; tab di varian lain tidak terpengaruh. Deskripsi admin baru tampil setelah restart berikutnya.
- **Gate kualitas (ringkas):** PASS tanpa kartu terpotong di 6 viewport dan 13 titik penerbangan; PASS panel/header/footer tidak tertutup kartu; PASS tidak ada overflow/scroll tambahan; PASS mobile nyata; PASS reduced motion; PASS tanpa loop baru; PASS hanya `transform`/`opacity` yang dianimasikan; PASS guard versi 4; PASS 35 test.

## 11. Amendemen 2026-12-16: Roda Undian Satu Layar Penuh + UI/UX Antislop

### 11.1 Design Read dan alasan keputusan

**Design Read:** panggung seremoni undian kampus untuk penonton proyektor, dalam bahasa institusional hijau-emas yang sudah ada, dial **ENERGY 3 / RHYTHM 3 / MOTION 3**. Undian jarang dan disengaja, jadi satu momen ekspresif penuh layar dibenarkan; idle harus tenang.

- **Warna:** hijau UNJANI, emas, dan krem sudah menjadi identitas; sinar emas satu layar memperluas identitas itu, bukan palet baru. Tidak ada biru-ungu, neon, atau gradien default.
- **Layout:** satu roda raksasa sebagai titik fokus, rail status nyata di atasnya, plakat hasil menimpa bagian bawah roda saat hasil muncul. Ruang aman dihitung dari header, panel, footer, dan viewport supaya tidak ada yang terpotong atau tertutup.
- **Tipografi:** Sora untuk angka dan plakat, IBM Plex Mono untuk rail dan label hadiah; keduanya sudah menjadi suara institusional aplikasi. Label roda radial dengan nomor `HADIAH 01..` mengikuti jumlah segmen nyata.
- **Motion:** wind-up, putaran 7–8 putaran, deselerasi, kunci pointer, lalu plakat naik. Tidak ada loop idle. Gerak total di bawah 5 detik (3,6 detik antisipasi + sekitar 1,3 detik gerak reveal), sehingga tidak memerlukan kontrol pause.
- **Aksen:** emas hanya di pointer, lampu marquee, sinar, dan garis plakat; hijau menjadi dasar; plakat memakai permukaan krem matte.
- **Aset:** tidak ada aset baru. Crest memakai `seal-rosette.svg` yang sudah ada; pointer dan hub memakai SVG inline yang sudah ada. Tidak ada logo, avatar, atau ilustrasi baru.
- **Data:** rail "Sisa n hadiah" dan nomor hadiah berasal dari state nyata; tidak ada statistik, testimoni, atau angka karangan.

### 11.2 Perubahan UI/UX

- **Roda besar satu layar:** ukuran panggung dihitung dari ruang aman. Pada 1920 roda tampil 844 px (sebelumnya panggung 600 px dengan roda sekitar 420 px); pada 1440 668 px; 1280 578 px; 1024 547 px; 768 562 px; 390 350 px. Panggung memakai `overflow: visible`; `.front-main` di-clip hanya selama panggung Roda aktif agar cincin/percikan tidak menambah scroll.
- **Sinar satu layar:** lapisan `position: fixed` `.roda-screen-rays` ditambahkan ke `.front-page`; menutupi seluruh layar tanpa menambah `scrollHeight`. Dimatikan saat idle, menyala saat putaran, dan menetap di 0,58 saat hasil.
- **Rail status:** "RODA UNDIAN" dan "Sisa n hadiah" (state nyata), sejajar dengan padding halaman; tetap terlihat selama putaran.
- **Roda:** 9 segmen (mengikuti sisa hadiah), label `MOBIL` dan `HADIAH 01..09`, 27 lampu marquee yang mengejar hanya saat energi gerak > 0, speed arc, rim emas, hub bintang, pointer emas.
- **Urutan gerak:** 450 ms wind-up (roda mundur, pointer terangkat, sinar mulai) → putaran dengan easing kustom → melambat → pointer mengunci dengan overshoot → hub berdenyut → 3 cincin dan 26 percikan → plakat naik dengan crest, kicker, nama Unit Kerja per kata, garis emas, dan hadiah.
- **Plakat:** permukaan krem matte, crest rosette, tipografi display; tetap di dalam panggung pada semua viewport; nama panjang muat tanpa keluar panggung.
- **Idle tenang:** rotasi idle dihapus; loop CSS lama (`pointer-sway`, `hub-breathe`, `pointer-buzz`, `hub-spin-pulse`) dinonaktifkan; loop ambien global di halaman Roda (orbit, dot event, dot progres, aura modal) juga dimatikan saat `is-roda-stage`. Loop rAF berhenti saat tidak ada gerak.
- **State dan pembersihan:** perubahan sisa hadiah saat reveal ditunda sampai reset agar roda tidak berubah di bawah plakat; `setState` memperbarui rail; resize/observer menghitung ulang layout; `destroy()` menghapus overlay, kelas, observer, listener, dan menganimasikan sisa.
- **Guard:** `--choreo-version: 5`; halaman lama dengan CSS versi 1–4 memuat ulang otomatis saat modul baru dimuat.
- **Kontrol:** tombol Putar, modal, fokus, dan keyboard tidak diubah; semua kontrol native yang ada tetap dipakai.

### 11.3 Verifikasi

- **Enam viewport (reduced, tableau akhir):** 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024, 390×844. Semua: panggung, rail, dan plakat di dalam viewport; panggung di dalam `.front-main`; rail di bawah header; plakat di dalam panggung saat hasil; **0 tumpang tindih dengan panel/footer**; `scrollWidth = lebar viewport`; `scrollHeight` sama dengan tinggi konten dasar (1080, 900, 800, 768; 1171 pada 768; 1116 pada 390).
- **Slow motion 0,25×:** 12 titik sampel (antisipasi 450–3350 ms, reveal 120–1400 ms) + final. Semua: tidak ada panggung/plakat/pointer yang terpotong; `scrollHeight` tetap 1080; sinar 0,52 → 0,84 → 0,70 saat antisipasi, 0,97 → 1 → 0,58 saat reveal; plakat 0 → 0,92 → 1; 0 error.
- **Alur nyata desktop (DB tes):** tiga undian: `Fakultas Kedokteran` / Mobil 2023 (5,25 dtk), `Fakultas Kedokteran Gigi` / Mobil 2026 (5,39 dtk), `Fakultas Ilmu Sosial dan Ilmu Politik` / Mobil 2026 (5,44 dtk; waktu dinding termasuk jaringan; gerak animasi sendiri di bawah 5 dtk). Semua: plakat di dalam panggung, nama panjang 232 px tinggi dan muat, rail "Sisa 7 hadiah" saat hasil lalu turun ke 6 setelah reset, fokus modal lalu `spinButton`, 0 error.
- **Mobile nyata 390×844:** klik menggeser halaman ke `scrollY = 56`; panggung di `top = 136`; spin 5,46 dtk; nama `Fakultas Ilmu dan Teknologi Kesehatan` muat di plakat 315 px (lebar teks 285 px, tinggi 43 px); 0 elemen terpotong; 0 tumpang tindih panel; tanpa overflow horizontal; 0 error.
- **Reduced motion:** modal 230 ms; animasi berjalan 0; sinar 0,58; plakat 1; fokus benar; 0 error.
- **Idle:** `document.getAnimations()` berjalan 0 pada preview Roda setelah entrance; rAF berhenti; tidak ada loop.
- **Pindah varian:** Roda → Marmer lewat admin; overlay 1 → 0, kelas `is-roda-stage` dan `.roda-frame`/`.vm-roda` hilang, scroll kembali normal, 0 error.
- **Live preview (port 3000, tanpa menyentuh acara):** penanda 5; idle animasi berjalan 0; panggung 844 px; satu putaran selesai 5,09 dtk; panggung/rail/plakat utuh, rail di bawah header, tanpa tumpang tindih panel, scroll 1920×1080, sinar 0,58, 0 error. Guard diuji dengan menurunkan penanda ke 4 lalu memuat modul baru: halaman reload otomatis, kembali dengan penanda 5, satu overlay, panggung 844 px.
- **Teks 200% (lebar 640 px, ekuivalen zoom 200% dari 1280):** teks plakat dan rail tidak keluar wadah (`unit.scrollWidth = unit.clientWidth = 174`), tanpa overflow horizontal; halaman dapat digulir ke panggung.
- **Kontras (dihitung):** label roda terendah `#062E1B` di `#C49010` = 5,19:1; hijau terendah `#F8F0D8` di `#1A7045` = 5,35:1; rail `#705200` di atas sinar = 6,51:1; plakat 6,08–14,61:1; prize 6,19:1.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan diulang di tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` 30 file lulus.
- **Dokumentasi:** [roda-koreografi.png](screenshots/roda-koreografi.png), [roda-undian.png](screenshots/roda-undian.png), [11-varian.png](screenshots/11-varian.png), dan [admin-tampilan.png](screenshots/admin-tampilan.png) diperbarui.

### 11.4 antislop Delivery Gate

Mode: **DURING** (dipilih operator pada tugas ini).

**Block 1: Hard Gate**

- **R-02 PASS:** tidak ada em dash di copy, kode, atau dokumen baru Roda; pemisah memakai titik, koma, titik dua, atau tanda hubung.
- **R-03 PASS:** 390×844 tanpa overflow horizontal; teks tidak keluar wadah; plakat, rail, dan roda tidak terpotong; tombol Putar native dan target sentuh lama tetap ≥44 px.
- **R-17 PASS:** hanya angka nyata dari state: "Sisa n hadiah" dan nomor `HADIAH 01..n` mengikuti sisa hadiah; tidak ada statistik.
- **R-18 PASS:** tidak ada testimoni.
- **R-23 PASS:** tidak ada aset baru; crest memakai rosette yang sudah ada, pointer dan hub SVG lama; tidak ada perubahan logo/avatar/ilustrasi.
- **R-24 PASS:** tidak ada perubahan navigasi; semua tautan yang ada tetap berfungsi.
- **R-25 PASS:** kontras dihitung untuk seluruh teks baru; nilai terendah 5,19:1 (label roda) dan 6,08:1 (plakat).
- **R-26 PASS:** tidak ada kontrol baru; Putar dan modal sudah diuji di alur nyata dan pratinjau.
- **R-27 PASS:** state kosong/menunggu/galat aplikasi tidak diubah; error panggung tetap ditangani front; mode pratinjau dan normal diuji.
- **R-28 PASS:** tidak ada FAQ.
- **R-32 PASS:** keyboard tidak diubah; modal fokus `resultContinue`, lalu kembali ke `spinButton`; tidak ada `outline: none` baru.
- **R-33 PASS:** semua perubahan ditulis di sumber dengan patch; tidak ada skrip patch; salinan kerja dihapus sebelum commit.
- **R-34 PASS:** tidak ada theme toggle; tema terang institusional dipertahankan; tidak ada mode gelap yang rusak.
- **R-35 PASS:** aplikasi dijalankan; alur nyata 3 undian desktop, 1 undian mobile, pratinjau, reduced motion, enam viewport, idle, dan pindah varian direkam di bagian 11.3.
- **R-36 PASS:** tidak ada klaim keamanan/kinerja/pelanggan karangan; angka yang dilaporkan adalah hasil ukur.
- **R-37 PASS:** Design Read dideklarasikan sebelum implementasi dan diambil dari identitas yang sudah ada.
- **R-38 PASS:** tidak ada konten karangan; semua nama, hadiah, dan hitungan berasal dari state.
- **R-39 PASS:** kontrol native dengan nama aksesibel; gambar dekoratif `alt=""`/`aria-hidden`; `prefers-reduced-motion` dihormati; gerak Roda selesai di bawah 5 detik sehingga tidak memerlukan pause; loop idle dihapus.
- **R-40 PASS:** tidak ada media baru; tidak ada skrip pihak ketiga; tidak ada klaim skor/kecepatan yang tidak diukur.

**Block 2: Purpose-Gate**

- **R-01 PASS:** hijau-emas adalah palet institusional; sinar dan glow emas menandai momen undian dan memusatkan perhatian pada roda, bukan hiasan default.
- **R-04 PASS:** bintang/hub/pointer adalah kosa kata roda hadiah; crest rosette adalah identitas institusi; tidak ada ikon AI generik.
- **R-06 PASS:** Sora dan IBM Plex Mono sudah menjadi tipografi merek; label besar di roda adalah konten, bukan monospace dekoratif.
- **R-07 PASS:** tidak ada grid/dot pattern; sinar radial adalah motif seremoni yang sudah dipakai panggung lain.
- **R-08 PASS:** panah hanya pada tombol Putar bersama yang sudah ada, sebagai penanda aksi; tidak ditambah ke elemen lain.
- **R-09 PASS:** pill hadiah dan rail adalah label fungsional (hadiah dan sisa hadiah), bukan badge dekoratif.
- **R-10 PASS:** tidak ada glassmorphism; plakat solid.
- **R-12 PASS:** bayangan hanya pada plakat (elevasi hasil di atas roda) dan roda (pijakan); tidak semua komponen mengambang.
- **R-13 PASS:** glow dibatasi pada rim/lampu marquee dan sinar saat putaran; tombol dan panel tidak diberi glow baru.
- **R-14 PASS:** N/A; tidak ada kartu fitur.
- **R-19 PASS:** motion mengikuti dial MOTION 3, dipicu tombol, punya urutan sebab-akibat (wind-up → putar → kunci → plakat), idle statis; loop Roda dihapus.
- **R-22 PASS:** N/A; tidak ada ilustrasi baru.

**Block 3: Liveliness**

- **PASS** dial eksplisit: ENERGY 3 / RHYTHM 3 / MOTION 3.
- **PASS** satu titik fokus: roda raksasa; panel, rail, dan plakat defer.
- **PASS** whitespace terstruktur: rail di atas, roda di tengah, plakat di bawah; panel terpisah.
- **PASS** satu aksen: emas pada pointer/marquee/sinar/plakat; hijau sebagai dasar.
- **PASS** motif identitas: marquee + rosette + nomor `HADIAH 0n` + tipografi Sora/Mono.
- **PASS** Design Read dideklarasikan sebelum implementasi.
- **PASS** konsisten dengan dial: idle tenang, satu momen besar, hasil jelas.

**Block 4: Craftsmanship & Quality Locks**

- **C-1 PASS:** setiap keputusan punya alasan tertulis di 11.1.
- **C-2 PASS:** tidak ada kontrol mati; tidak ada kontrol baru.
- **C-3 PASS:** hanya elemen yang dibutuhkan panggung undian: rail status, roda, plakat hasil.
- **C-4 PASS:** idle, putar, hasil, reduced motion, resize, pindah varian, dan mobile diuji.
- **C-5 PASS:** tidak ada data/klaim karangan.
- **R-05 PASS:** panggung tunggal, bukan template; komposisi mengikuti alur undian.
- **R-11 PASS:** radius bervariasi: roda bulat, plakat 16–22 px, pill hadiah, tombol lama; tidak semua pill.
- **R-15 PASS:** CTA "Putar" spesifik untuk aksi.
- **R-16 PASS:** tidak ada buzzword.
- **R-20 PASS:** identitas UNJANI jelas; tidak bisa ditukar dengan produk lain tanpa terasa berubah.
- **R-21 PASS:** tema terang dipilih untuk acara siang/proyektor dan konsisten dengan merek; tidak ada permintaan dark mode.
- **R-29 PASS:** hijau, emas, krem + netral; tidak lebih dari 3 warna inti + 1 aksen.
- **R-30 PASS:** tidak meniru produk populer.
- **R-31 PASS:** alasan warna, layout, tipografi, gerak, aksen, aset, dan data ditulis satu baris di 11.1.
- **UI checklist PASS:** palet merek; aksen terbatas; tanpa emoji; tidak ada template/bento/terminal; tidak ada nested box; tanpa eyebrow pill; semua aksi nyata; motion sesuai dial; glass/glow/shadow/radius dalam batas; dot status nyata; angka nyata; state dan breakpoint diuji; media aman.
- **Human checklist PASS:** kontras teks dan non-teks diverifikasi; fokus terlihat dan diuji; keyboard dan Escape diuji; empty/loading/error aplikasi tetap ada; teks memakai `clamp` dan wrap; tidak ada input baru yang tertutup keyboard.
- **Layoutmobile checklist PASS:** state mobile dirancang (rail, roda 350 px, plakat overlay); breakpoint 390, 768, 1024, 1280, 1440, 1920 diuji; tanpa overflow; target sentuh lama; tidak ada hover-only interaction; tanpa nav baru.

### 11.5 Deployment

- Yang berubah: `public/js/variants/roda.js`, `public/js/variants/index.js`, `public/js/variants/_shared.js` (guard 5), `public/variants.css`, dokumentasi, dan gambar. Tidak ada perubahan backend, API, database, atau skema.
- Server live tidak di-restart; event operator tetap berjalan. Tab lama dengan CSS versi 1–4 memuat ulang otomatis sekali saat beralih ke Roda; tab yang tetap di varian lain tidak terpengaruh. Deskripsi admin baru tampil setelah restart berikutnya.
- Gate kualitas: **PASS** seluruh blok di 11.4; tidak ada FAIL.

## 12. Amendemen 2026-12-16: Evaluasi dan Perbaikan Halaman Utama dengan antislop

Mode: **DURING** (pilihan sesi yang sama). Lingkup: halaman depan publik `/` dan seluruh state-nya; panel admin tidak diubah.

### 12.1 Metode audit

- Audit runtime pada 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024, 640×800, 390×844, 360×800, dan 320×800.
- State yang diperiksa: boot loading, koneksi gagal, draft, running idle, sibuk/spin, modal hasil, ringkasan selesai, preview, dan panggung gagal dimuat.
- Semua 11 varian diperiksa dalam keadaan idle di 390 px: daftar animasi berjalan, overflow horizontal, dan target sentuh.
- Pemeriksaan keyboard: urutan Tab, skip link, Escape pada modal, pengembalian fokus; pemeriksaan aksesibilitas: heading, landmark, alt gambar, ID ganda, nama aksesibel, kontras teks dan non-teks; pemeriksaan copy: em dash, emoji, buzzword, angka nyata.

### 12.2 Temuan dan perbaikan

1. **Loop idle di halaman utama (R-19).** Ditemukan 4 loop global (orbit-drift, event-pill-pulse, current-dot-breathe, result-aura-drift) dan loop ambien varian (bola, papan, marmer, domino, serta aturan CSS varian lain). Semua loop idle dihapus. Hasil: `document.getAnimations()` berjalan **0** pada desktop idle dan **0** pada 11 varian di 390 px; modal hanya memakai animasi masuk sekali; setelah modal ditutup, animasi berjalan 0. Spinner dan sheen hanya aktif selama tombol sibuk; boot screen hanya selama memuat.
2. **Kombinasi kapsul status (R-09).** Pill "ACARA BERLANGSUNG" sebelumnya menggabungkan kapsul, border, bayangan, titik, glow, pulse, dan kapital semua. Kini status acara adalah teks biasa dengan titik status: tanpa border, latar, bayangan, pulse, atau kapital paksa; teks 12,8 px; titik hijau 5,9:1 dan emas 5,33:1. Label footer "Tampilan aktif" dan tag "Pratinjau" memakai huruf biasa; label "Mode pratinjau" tidak lagi diulang di footer; modal memakai "Tutup pratinjau" (bukan "Tutup Pratinjau").
3. **Teks terlalu kecil.** Sebelumnya label 8,64–10,88 px (label varian 8,64 px, teks status 9,28 px, footer 9,98 px, eyebrow 9,47 px, `UNDIAN KE-` 10,72 px, label ringkasan 9,28–10,72 px). Ukuran dinaikkan: event 12,8 px, footer 13,12 px desktop / 11,52 px mobile, label varian dan tag 11,52 px, link keluar 12,48 px, eyebrow 12,48 px, `UNDIAN KE-` 12,8 px, label ringkasan 12,48 px, hadiah 12,8 px, brand-sub 10,88–12,16 px. Tidak ada label di bawah 10,2 px pada lebar yang diuji.
4. **Target sentuh link pratinjau.** "Kembali ke tampilan acara" sebelumnya 142×16 px desktop dan 328×21 px mobile. Kini 169×44 px desktop dan 328×44 px (298×44 pada 360, 258×44 pada 320), memakai `inline-flex`, `min-height: 44px`, dan garis bawah sebagai penanda tautan.
5. **Escape tidak menutup modal.** Handler `cancel` sebelumnya selalu `preventDefault()` sehingga Escape tidak berfungsi. Kini Escape menutup dialog, menjalankan handler close, mereset panggung, dan mengembalikan fokus ke `spinButton`; diuji di desktop, preview, dan mobile.
6. **Tombol nonaktif masih menampilkan panah.** Pada state draft, tombol "Kocok" nonaktif masih menampilkan panah. Panah kini disembunyikan saat `:disabled`; label dan status tetap jelas.
7. **Nama aksesibel tombol pratinjau tidak memuat label terlihat.** Sebelumnya `aria-label="Coba animasi Roda Undian"` sementara label terlihat "Putar". Kini `aria-label="Coba animasi Roda Undian: Putar"`, sehingga memenuhi Label in Name.
8. **Ringkasan terlalu ramai.** Garis emas dekoratif di setiap kartu dan bayangan pada 9 kartu dihapus; kartu menjadi daftar datar dengan border. Eyebrow "ACARA SELESAI" yang menduplikasi status event dihapus; heading "Daftar Pemenang" langsung mengikuti header. Label "Undian ke-1" dan "Mobil 2023" memakai huruf biasa, bukan kapital semua.
9. **Fokus dan keyboard.** Ring fokus `#8A6500` di atas putih 5,33:1 (lulus 3:1). `outline: none` pada heading ringkasan diganti ring `:focus-visible`; skip link 201×44 px ditambahkan sebagai Tab stop pertama dan memindahkan fokus ke tombol undian.
10. **Batas dan indikator non-teks.** Tombol utama dan tombol modal mendapat border emas gelap `#8A6500` (5,33:1 terhadap putih). Penanda progres aktif mendapat border emas yang sama (sebelumnya gradien emas muda tanpa batas). Titik status statis. Kartu ringkasan tidak lagi mengambang.
11. **Copywriting.** Tidak ada em dash atau emoji di copy halaman utama. Heading dan tombol memakai kalimat langsung: "Daftar Pemenang", "Putar", "Lanjut", "Tutup pratinjau", "Kembali ke tampilan acara". Pesan error spesifik: "Belum dapat terhubung. Periksa server undian, lalu muat ulang halaman." dan "Tampilan undian tidak dapat dimuat. Muat ulang halaman." Semua angka berasal dari state.

### 12.3 Verifikasi

- **Idle:** desktop normal dan 11 varian di 390 px: animasi berjalan 0; setelah modal ditutup: 0; setelah pindah varian: tidak ada sisa animasi.
- **Viewport:** 1920, 1440, 1280, 1024, 768, 640, 390, 360, 320: `scrollWidth = lebar viewport`, tidak ada overflow header, semua target interaktif ≥44 px, tidak ada teks terpotong. Lebar 640 (ekuivalen zoom 200% dari 1280) juga bersih.
- **Keyboard:** Tab pertama → skip link (44 px, terlihat); Enter → fokus `spinButton`; tombol bisa diaktifkan; modal fokus `resultContinue`; Escape menutup modal dan fokus kembali ke `spinButton`; tombol "Lanjut" juga berfungsi.
- **State:** draft (tombol nonaktif tanpa panah, status "Menunggu panitia memulai undian.", event "Belum dimulai"); running; modal; preview (tombol `aria-label` memuat "Putar", tag "Pratinjau", link 44 px, "Tutup pratinjau"); selesai (9 kartu, event "Acara selesai", tanpa animasi berjalan); panggung gagal ("Tampilan undian tidak dapat dimuat. Muat ulang halaman.", tombol nonaktif); koneksi gagal ("Belum dapat terhubung", instruksi muat ulang).
- **Ringkasan:** desktop 1920×1080 tanpa scroll; mobile 390×844 `scrollHeight = 1479`, tanpa overflow horizontal; 9 kartu datar; heading dan label terbaca.
- **Kontras:** teks utama 15,42:1; muted 6,45:1 (6,07:1 di surface-2); emas 5,33:1 di putih, 5,24:1 di krem; teks tombol di emas 10,14:1; border tombol 5,33:1; ring fokus 5,33:1; titik hijau 5,9:1; titik emas 5,33:1; teks skip link 13,73:1.
- **Roda setelah perubahan chrome:** panggung 837 px pada 1920 (menyesuaikan header yang sedikit lebih tinggi), rail di bawah header, plakat di dalam panggung, tanpa clipping, `scrollHeight = 1080`, 0 error.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan diulang di tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` 30 file lulus.
- **Dokumentasi:** [halaman-utama-desktop.png](screenshots/halaman-utama-desktop.png), [halaman-utama-mobile.png](screenshots/halaman-utama-mobile.png), [11-varian.png](screenshots/11-varian.png), [modal-hasil-desktop.png](screenshots/modal-hasil-desktop.png), [modal-hasil-mobile.png](screenshots/modal-hasil-mobile.png), [ringkasan-desktop.png](screenshots/ringkasan-desktop.png), dan [ringkasan-mobile.png](screenshots/ringkasan-mobile.png) diperbarui. Storyboard panggung varian tetap menjadi bukti koreografi; chrome header/footer pada gambar tersebut berasal dari build sebelumnya.

### 12.4 antislop Delivery Gate (halaman utama)

**Block 1: Hard Gate**

- **R-02 PASS:** copy halaman utama bebas em dash dan emoji; tidak ada kapital semua untuk kalimat; "SELAMAT!" hanya headline momen pemenang.
- **R-03 PASS:** 390, 360, 320 tanpa overflow horizontal; 640/768/1024/1280/1440/1920 bersih; target interaktif ≥44 px; tidak ada teks terpotong.
- **R-17 PASS:** semua angka dari state: undian ke-n, total 9, sisa hadiah, nomor undian ringkasan; tidak ada statistik.
- **R-18 PASS:** tidak ada testimoni.
- **R-23 PASS:** tidak ada aset baru atau yang dihapus; logo dan ikon tidak diubah.
- **R-24 PASS:** navigasi tidak diubah; skip link hanya lompatan dalam halaman.
- **R-25 PASS:** seluruh pasangan teks dihitung; terendah 5,24:1; tidak ada teks di bawah AA.
- **R-26 PASS:** tombol Putar/Kocok, Lanjut, Tutup pratinjau, dan link kembali berfungsi; tidak ada kontrol mati; state draft menonaktifkan tombol dengan benar.
- **R-27 PASS:** loading ("Menyiapkan panggung"), error koneksi ("Belum dapat terhubung" + langkah), error panggung ("Muat ulang halaman"), ringkasan memuat, dan preview memiliki pesan spesifik.
- **R-28 PASS:** tidak ada FAQ.
- **R-32 PASS:** skip link, urutan Tab, Escape menutup modal, fokus kembali, ring fokus terlihat; tidak ada `outline: none` tanpa pengganti.
- **R-33 PASS:** perubahan di sumber dengan patch; tidak ada skrip patch; salinan kerja dibersihkan.
- **R-34 PASS:** tema terang institusional dipertahankan; tidak ada toggle tema yang dijanjikan.
- **R-35 PASS:** aplikasi dijalankan; state, lebar, keyboard, dan alur nyata diuji; bukti di 12.3.
- **R-36 PASS:** semua klaim disertai pengukuran; tidak ada metrik karangan.
- **R-37 PASS:** arah visual dan motion sudah ada dan konsisten; tidak ada redesign acak.
- **R-38 PASS:** tidak ada konten karangan.
- **R-39 PASS:** kontrol native, nama aksesibel, `alt` dekoratif benar, reduced motion dihormati; loop idle dihapus; tidak ada gerak terus-menerus di halaman utama.
- **R-40 PASS:** tidak ada media atau skrip pihak ketiga baru; gambar punya dimensi; tidak ada klaim performa tanpa ukur.

**Block 2: Purpose-Gate**

- **R-01 PASS:** palet hijau-emas sudah menjadi identitas; tidak ada gradien generik baru.
- **R-04 PASS:** ikon varian dan ornamen orbit adalah aset identitas; tidak ada ikon AI generik.
- **R-06 PASS:** Sora, DM Sans, dan IBM Plex Mono sudah menjadi sistem tipografi; label kecil dinaikkan agar terbaca.
- **R-07 PASS:** tidak ada grid/dot pattern dekoratif; orbit adalah motif seremoni.
- **R-08 PASS:** panah hanya pada tombol aksi utama sebagai penunjuk arah; tombol Lanjut dan Tutup pratinjau tanpa panah.
- **R-09 PASS:** kapsul status dekoratif dihapus; label yang tersisa (tag pratinjau, badge hadiah, status tampilan aktif) membawa informasi nyata dan tanpa pulse/glow.
- **R-10 PASS:** tidak ada glassmorphism baru; modal memakai backdrop blur fungsional untuk memisahkan dialog.
- **R-12 PASS:** bayangan hanya pada panel, modal, tombol, dan pill status; kartu ringkasan kini datar.
- **R-13 PASS:** glow dikurangi (dot progres, titik status); tidak ada glow dekoratif baru.
- **R-14 PASS:** N/A; tidak ada kartu fitur.
- **R-19 PASS:** tidak ada loop idle; animasi hanya masuk sekali, spinner saat sibuk, dan koreografi terpicu.
- **R-22 PASS:** N/A; tidak ada ilustrasi baru.

**Block 3: Liveliness**

- **PASS** dial tetap ENERGY 3 / RHYTHM 3 / MOTION 3 untuk panggung, dengan halaman utama yang tenang saat idle.
- **PASS** satu titik fokus per layar: panggung undian; panel kontrol adalah satu-satunya blok aksi.
- **PASS** whitespace terstruktur: header, panggung + panel, footer; ringkasan grid 3×3.
- **PASS** aksen emas terbatas pada aksi, hadiah, dan penanda aktif.
- **PASS** motif identitas: logo, orbit, ikon varian, Sora/Mono.
- **PASS** alasan keputusan tertulis di 12.2 dan README.
- **PASS** konsisten: idle tenang, aksi jelas, hasil terbaca.

**Block 4: Craftsmanship & Quality Locks**

- **C-1 PASS:** setiap perbaikan punya alasan di 12.2.
- **C-2 PASS:** tidak ada kontrol mati; state draft/error diuji.
- **C-3 PASS:** hanya elemen yang dibutuhkan: brand, status, panggung, progres, tombol, sisa hadiah, ringkasan, modal.
- **C-4 PASS:** semua state utama dan lebar diuji; keyboard diuji.
- **C-5 PASS:** data nyata; tidak ada angka/klaim karangan.
- **R-05 PASS:** panggung tunggal, bukan template landing.
- **R-11 PASS:** radius bervariasi: tombol 18 px, panel 28–32 px, kartu ringkasan 16–22 px, pill status; tidak semua pill.
- **R-15 PASS:** CTA spesifik per varian; "Lanjut" dan "Tutup pratinjau" sesuai konteks.
- **R-16 PASS:** tidak ada buzzword atau klaim kosong.
- **R-20 PASS:** identitas UNJANI jelas; tidak dapat ditukar dengan produk lain.
- **R-21 PASS:** tema terang sesuai acara dan merek; tidak ada dark mode yang dijanjikan.
- **R-29 PASS:** hijau, emas, krem, netral; tidak ada palet tambahan.
- **R-30 PASS:** tidak meniru produk populer.
- **R-31 PASS:** alasan warna, layout, tipografi, gerak, aksen, aset, dan data tertulis.
- **UI checklist PASS:** palet merek; aksen terbatas; tanpa emoji; bukan template; tanpa nested box; eyebrow berlebih dihapus; aksi nyata; motion sesuai dial; glass/glow/shadow/radius terukur; status nyata; angka nyata; state dan breakpoint diuji; media aman.
- **Human checklist PASS:** kontras teks 5,24–15,42:1; non-teks ≥3:1; fokus terlihat; skip link; Escape; 44 px; tanpa input baru; teks memakai clamp/wrap; 200% lebar 640 bersih.
- **Layoutmobile checklist PASS:** state mobile dirancang; 320–390 diuji; tanpa overflow; target 44 px; tanpa hover-only; tanpa nav baru.
- **Copywriting checklist PASS:** heading mengikuti isi; tanpa buzzword; angka nyata; tanpa em dash; kalimat langsung; suara institusional; error/loading menyebut sebab dan langkah.
- **Code comment checklist PASS:** tidak ada komentar baru; perubahan kode tanpa komentar dekoratif.

### 12.5 Deployment

- Yang berubah: `public/index.html`, `public/style.css`, `public/variants.css`, `public/js/front.js`, `public/js/variants/_shared.js` (guard 6), README, dokumen, dan gambar. Tidak ada perubahan backend, API, database, skema, atau panel admin.
- Server live tidak di-restart; event operator tetap berjalan. Tab lama perlu dimuat ulang untuk memuat UI baru; guard 6 memuat ulang otomatis sekali bila tab lama beralih varian. Sesi admin tetap hidup.
- Gate: **PASS** seluruh blok 12.4; tidak ada FAIL.

## 13. Amendemen 2026-12-16: Kartu Terpilih, Tumpuk lalu Melebar, Dikocok Saling Timpa, Berterbangan, Satu Kartu Terbuka

Menggantikan koreografi dan timing Kartu Terpilih pada bagian 9, 10, dan 12. Permintaan operator: kartu mula-mula menumpuk, lalu melebar sejumlah 9 kartu, lalu mengacak saling timpa beberapa kali, lalu kartu berterbangan ke segala arah, lalu satu kartu terpilih dan terbuka. Mode antislop tetap **DURING**.

### 13.1 Arah dan urutan gerak

- **Design Read:** panggung seremoni undian kampus hijau-emas di proyektor, ENERGY 3 / RHYTHM 3 / MOTION 3; satu titik fokus, kartu pilihan; frekuensi undian jarang (satu kali per hadiah), jadi koreografi ekspresif dibenarkan, tetapi tetap di bawah 5 detik dan tanpa loop idle.
- **Urutan enam gerak:**
  1. **Menumpuk:** idle adalah tumpukan rapat 9 kartu (8 belakang + 1 utama) dengan tepi dan sudut sedikit bergeser; tidak ada gerak saat idle.
  2. **Melebar 9 kartu:** tumpukan mengencang 210 ms, lalu kesembilan kartu melebar ke seluruh ruang aman. Pada layar lebar (ruang aman minimal 780 px) kartu membentuk busur 9 kartu; pada layar sempit menjadi kisi 3x3 agar kesembilan kartu tetap terbaca. Kartu berhenti sesaat di posisi melebar.
  3. **Kocok saling timpa:** kartu berkumpul ke tengah, terbelah menjadi paket kiri (5 kartu) dan kanan (4 kartu), lalu menyilang saling timpa dalam tiga lintasan. Setiap lintasan mempertemukan kedua paket di tengah dengan offset vertikal dan rotasi, sehingga kartu benar-benar bertumpuk saat menyilang.
  4. **Berterbangan ke segala arah:** dari tumpukan tengah, kesembilan kartu melesat radial ke sembilan arah berbeda sampai tepi ruang aman (atas, kanan, bawah, kiri, dan diagonal), dengan rotasi dan yaw berbeda; semuanya tetap di dalam layar dan tidak menabrak header, panel, atau footer.
  5. **Satu kartu terpilih:** kartu utama kembali ke tengah pada ukuran penuh, sementara delapan kartu lain berhenti di tepi; cincin emas dan kilau menandai kartu pilihan. Tidak ada kartu yang terpotong.
  6. **Terbuka:** kartu pilihan membuka lipatan 3D 180 derajat dengan overshoot (bukan putaran 540 derajat), lalu crest, kicker, nama Unit Kerja per kata, garis emas, hadiah, dan footer tersusun; tiga cincin, sinar emas `fixed` satu layar, dan 22 percikan mengiringi. Delapan kartu lain memudar ke 0,2 di tepi.
- **Durasi:** metadata `anticipateMs: 3000`, `revealMs: 1300`. Gerak aktual 3000 ms antisipasi + 1144 ms reveal = **4,14 detik**, di bawah 5 detik; tidak perlu pause control. Wall-clock alur nyata termasuk jaringan dan modal 4,36-4,83 detik.
- **Mobile:** tombol Tarik Kartu berada di bawah panggung, sehingga sebelum animasi dimulai panggung digulir ke tampilan (tepi atas 16 px). Tanpa ini, klik tombol di 390 px membuat panggung berada di atas viewport. `focusStage()` juga dipanggil pada reveal, sehingga reduced motion tetap menampilkan kartu terbuka di tengah.
- **Reduced motion:** antisipasi dilewati dan reveal `durationMs: 0`; kartu pilihan langsung tampil terbuka di tengah, delapan kartu lain di tepi, tanpa animasi berjalan.
- **Aset dan data:** tanpa aset baru atau dihapus; punggung kartu memakai `kartu-back.svg` yang sudah ada; hadiah dan nama berasal dari state nyata; tidak ada angka karangan.

### 13.2 Perubahan

- `public/js/variants/kartu.js`: ditulis ulang. 8 kartu belakang + 1 kartu utama; pose tumpuk, pose melebar adaptif (busur atau kisi 3x3), pose paket kocok kiri-kanan dengan tiga lintasan, pose sebar radial 9 arah, pose akhir kartu terpilih; `focusStage()`; flip 180 derajat dengan overshoot; kartu belakang memudar; `handleResize()` menghitung ulang saat hasil; `reset()` mengembalikan tumpukan rapat.
- `public/js/variants/index.js`: deskripsi, status, dan timing Kartu Terpilih (3,0 + 1,3 detik; "Tarik Kartu untuk membuka dek", "Kartu melebar, dikocok, lalu berterbangan", "Kartu pilihan kembali dan terbuka").
- `public/variants.css`: opasitas kartu belakang saat hasil 0,2; guard `--choreo-version: 7`.
- `public/js/variants/_shared.js`: guard 7.
- Dokumentasi: README, laporan ini, addendum spec/plan, dan gambar `kartu-koreografi.png`, `kartu-terpilih.png`, `koreografi-tiga-varian.png`, `11-varian.png`.
- Tidak ada perubahan backend, API, database, admin, atau varian lain.

### 13.3 Verifikasi

- **Slow motion 0,15x, 1920x1080 (10 sampel + 3 tangkapan lintasan kocok):**
  - Idle: 9 kartu, pusat x 636-667 (tumpuk), 0 kartu di luar layar, 0 tabrakan.
  - Melebar: 9 pusat unik x 132-1025, bounds x 33-1125, y 380-670; 0 di luar layar, 0 tabrakan panel/header/footer; 8 pasang kartu bersinggungan di busur.
  - Kocok: paket kiri x 412 dan kanan x 892; pada titik tengah lintasan, 9 kartu berkumpul di sekitar pusat (x 645-659, y 505-604), **36 pasang kartu saling timpa**, 0 di luar layar; tiga lintasan terdeteksi.
  - Berterbangan: 9 kartu di 4 kuadran, sebaran x 877 px dan y 585 px; bounds x 75-1092, y 150-955; 0 di luar layar, 0 tabrakan.
  - Terpilih: kartu utama di pusat (652, 551); 8 kartu lain di tepi; 0 di luar layar, 0 tabrakan.
  - Terbuka: class `is-revealed`, `is-flipped`; opasitas crest, kicker, unit, prize, foot = 1; kartu 320x471 di tengah; kartu belakang 0,2; 0 error.
- **Tujuh viewport tambahan (1440, 1280, 1024, 768, 390, 360, 320; plus 1920 di slow motion):** pada idle, melebar, terpilih, dan hasil: 9 kartu; 0 kartu di luar layar; 0 tabrakan panel, header, atau footer; tanpa overflow horizontal. Melebar: 9 pusat unik di semua lebar; 1920/1440 memakai busur, 1280/1024/768/390/360/320 memakai kisi 3x3. Kartu terbuka di dalam layar: 320 px 184x271, 390 px 229x337, 1440 px 320x471. Tidak ada teks keluar dari kartu; nama panjang muat.
- **Alur nyata (DB tes, 4 undian):**
  - Desktop 1920: Fakultas Kedokteran / Mobil 2023 (4,83 dtk), Fakultas Kedokteran Gigi / Mobil 2026 (4,41 dtk), Fakultas Ilmu Sosial dan Ilmu Politik / Mobil 2026 (4,36 dtk). Nama 3 baris muat di kartu 320x471; kartu di dalam layar; tidak menabrak panel; modal fokus `resultContinue`; Escape mengembalikan fokus ke `spinButton`; kartu kembali ke tumpukan 9 (sebaran pusat 31 px); 0 error.
  - Mobile 390: Fakultas Ilmu dan Teknologi Kesehatan / Mobil 2026 (4,69 dtk); panggung digulir (scrollY 58); kartu 229x337 di dalam layar; nama 3 baris muat; modal; Escape; tumpukan kembali; 0 error.
  - Preview nyata: modal terbuka 4,77 detik setelah klik; setelah Escape animasi 0; 0 error.
- **Reduced motion:** 1920 dan 390: idle 0 animasi; kartu terbuka 283 ms / 260 ms; kartu di dalam layar; 0 animasi berjalan; modal dan fokus benar; setelah Escape 0 animasi dan fokus kembali.
- **Idle:** 0 animasi berjalan pada semua lebar; tidak ada loop CSS atau rAF baru.
- **Guard 7:** sentinel 6 disuntikkan di halaman preview; pemanggilan `ensureChoreographyStyles()` memuat ulang halaman; hasil versi 7, satu panggung, 0 animasi.
- **Kontras kartu (diwarisi dari desain wajah kartu):** nama Unit Kerja 13,15-15,17:1; kicker emas 4,54-5,24:1; hadiah sekitar 4,77:1; footer 6,18:1.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan diulang di tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` semua file JS lulus.
- **Screenshot:** `kartu-koreografi.png` (8 fase: tumpuk, melebar, kocok bertumpuk, kocok menyilang, berterbang, terpilih, mulai terbuka, hasil), `kartu-terpilih.png` (FISIP nyata), `koreografi-tiga-varian.png` (baris Kartu diperbarui), `11-varian.png` (ubin Kartu diperbarui).

### 13.4 antislop Delivery Gate (lingkup: panggung Kartu Terpilih)

Laporan **scoped** untuk edit satu panggung; blok di luar edit tidak berubah.

**Hard Gate**

- **R-02 PASS:** copy baru tanpa em dash; emoji 0; pesan status dan deskripsi memakai kalimat langsung.
- **R-03 PASS:** 1920-320 diuji; 0 overflow; 9 kartu tidak terpotong; kartu 320-390 di dalam layar; target sentuh tidak berubah (44 px); mobile digulir ke panggung sebelum animasi.
- **R-17 PASS:** 9 kartu = 9 undian; nama dan hadiah dari state; tidak ada angka karangan.
- **R-18 PASS:** tidak ada testimoni.
- **R-23 PASS:** tanpa aset baru; punggung kartu dan rosette yang ada dipakai ulang.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** teks wajah kartu 4,54:1 ke atas; label kecil dan hadiah tetap di atas AA.
- **R-26 PASS:** tombol Tarik Kartu, modal, Lanjut, Tutup pratinjau, dan Escape berfungsi; tidak ada kontrol mati.
- **R-27 PASS:** idle, berjalan, preview, hasil, modal, gagal panggung, dan koneksi gagal tetap memiliki state yang jelas; tidak ada state baru yang kosong.
- **R-28 PASS:** tidak ada FAQ.
- **R-32 PASS:** modal fokus, Escape, pengembalian fokus; skip link dan ring fokus dari bagian 12 tetap berlaku.
- **R-33 PASS:** perubahan di sumber; tidak ada skrip patch; salinan kerja dibersihkan.
- **R-34 PASS:** tema terang tetap; tidak ada klaim toggle tema.
- **R-35 PASS:** dijalankan; 4 undian nyata desktop/mobile, preview, reduced, 8 lebar; 0 error.
- **R-36 PASS:** semua klaim disertai pengukuran; jumlah lintasan, durasi, dan jumlah kartu sesuai kode.
- **R-37 PASS:** arah dan dial sudah ada; urutan baru mengikuti permintaan operator dan bahasa gerak kartu.
- **R-38 PASS:** tidak ada konten karangan.
- **R-39 PASS:** kontrol native; reduced motion melewati seluruh koreografi; gerak 4,14 detik (di bawah 5 detik); tidak ada loop idle; kartu tidak beranimasi di luar layar mobile.
- **R-40 PASS:** tanpa media atau skrip pihak ketiga; animasi hanya `transform` dan `opacity`; 9 kartu memakai elemen yang sudah ada.

**Purpose-Gate**

- **R-01 PASS:** hijau-emas adalah identitas; sinar emas menandai hasil, bukan latar default.
- **R-04 PASS:** motif matahari/rosette dan punggung kartu adalah identitas kartu; tidak ada ikon generik baru.
- **R-06 PASS:** Sora, DM Sans, dan IBM Plex Mono dipertahankan; tidak ada tipografi baru.
- **R-07 PASS:** tidak ada grid atau dot pattern dekoratif; orbit adalah motif seremoni.
- **R-08 PASS:** panah tetap hanya di tombol aksi utama.
- **R-09 PASS:** tidak ada badge baru; pill hadiah adalah label hadiah nyata.
- **R-10 PASS:** tidak ada glassmorphism baru.
- **R-12 PASS:** bayangan kartu menandai elevasi kartu yang terbang dan kartu terpilih; tidak ada bayangan baru di luar kartu.
- **R-13 PASS:** glow terbatas pada cincin, percikan, sinar hasil, dan kilau kartu.
- **R-14 PASS:** N/A; kartu adalah objek permainan, bukan kartu fitur.
- **R-19 PASS:** tiap fase punya tujuan: menunjukkan 9 kartu, mengocok, menyebar, memilih, membuka; tidak ada gerak hias; tidak ada loop idle.
- **R-22 PASS:** N/A; tidak ada ilustrasi baru.

**Liveliness**

- **PASS** dial ENERGY 3 / RHYTHM 3 / MOTION 3; urutan enam gerak terasa sebagai satu pertunjukan.
- **PASS** satu fokus: kartu pilihan; kartu lain memudar ke tepi.
- **PASS** whitespace terstruktur: tumpukan di tengah, melebar ke tepi, kartu terpilih kembali ke pusat.
- **PASS** satu aksen emas: cincin, sinar, dan kilau pada momen terpilih.
- **PASS** motif identitas: punggung kartu bermatahari, rosette, emas-hijau.
- **PASS** alasan tiap fase tertulis di 13.1.

**Craftsmanship & Quality Locks**

- **C-1 PASS:** setiap fase punya alasan di 13.1.
- **C-2 PASS:** semua kontrol berfungsi; hasil nyata mengikuti state.
- **C-3 PASS:** tidak ada elemen baru yang hanya mengisi ruang; panggung tetap satu.
- **C-4 PASS:** state, lebar, reduced, keyboard, dan modal diuji.
- **C-5 PASS:** data nyata; tidak ada klaim karangan.
- **R-05 PASS:** panggung tunggal, bukan template.
- **R-11 PASS:** radius kartu 20 px, panel 28-32 px, tombol 18 px; bukan semua pill.
- **R-15 PASS:** CTA "Tarik Kartu" spesifik.
- **R-16 PASS:** tanpa buzzword.
- **R-20 PASS:** identitas UNJANI dan kartu hijau-emas tidak dapat ditukar dengan produk lain.
- **R-21 PASS:** tema terang; tidak ada dark mode yang dijanjikan.
- **R-29 PASS:** hijau, emas, krem, netral.
- **R-30 PASS:** tidak meniru produk populer.
- **R-31 PASS:** alasan urutan, layout adaptif, durasi, fokus kartu, dan reduced motion tertulis.
- **UI checklist PASS:** tanpa emoji; bukan template; satu panggung; aksi nyata; gerak sesuai dial; glow/radius/shadow terukur; state dan breakpoint diuji.
- **Human checklist PASS:** kontras 4,54-15,17:1; fokus dan Escape tetap; reduced motion; kartu terbuka tampil utuh di mobile; tidak ada input baru.
- **Layoutmobile checklist PASS:** 320, 360, 390, 768 diuji; tanpa overflow; kartu utuh; panggung digulir sebelum animasi; tanpa hover-only.
- **Copywriting checklist PASS:** deskripsi dan status spesifik; tanpa em dash; tanpa buzzword; angka nyata.
- **Code comment checklist PASS:** hanya komentar lama yang relevan; tidak ada komentar dekoratif baru.

**Blok di luar edit (tidak berubah):** halaman utama dan auditnya (bagian 12), Roda, Amplop, Tipografi, delapan varian lain, panel admin, API, database. Semua tetap mengikuti laporan sebelumnya; guard 7 hanya memaksa reload saat tab lama memuat modul varian.

### 13.5 Deployment

- Yang berubah: `public/js/variants/kartu.js`, `public/js/variants/index.js`, `public/js/variants/_shared.js` (guard 7), `public/variants.css`, README, dokumen, dan gambar.
- Server live tidak di-restart. Saat pemeriksaan akhir, event operator berjalan dengan `runId = 7`, `drawn = 2/9`, tampilan aktif **Kartu Terpilih**. State tidak disentuh oleh verifikasi.
- Tab Kartu yang sudah terbuka masih memegang koreografi lama; **muat ulang sekali** untuk memuat urutan baru. Guard 7 memuat ulang otomatis saat tab lama beralih varian. Sesi admin tetap hidup; deskripsi kartu admin baru tampil setelah restart berikutnya.
- Gate: **PASS** seluruh blok 13.4; tidak ada FAIL.

## 14. Amendemen 2026-12-16: Penghapusan Blok Status Tampilan di Footer

Permintaan operator: hapus blok `.variant-status` di footer layar depan (ikon varian, label "Tampilan aktif", nama varian, tag "Pratinjau", dan tautan "Kembali ke tampilan acara"). Mode antislop tetap **DURING**.

### 14.1 Perubahan

- `public/index.html`: blok `<div class="variant-status" id="variantStatus">` dihapus. Footer kini hanya berisi `<p>Panitia Undian Fakultas UNJANI</p>`.
- `public/js/front.js`: referensi `variantIcon`, `variantName`, `variantStatusLabel`, `variantTag`, dan `previewExit` dihapus dari konstanta dan `updateVariantChrome()`. Tidak ada kode yang membaca elemen yang sudah tidak ada.
- `public/variants.css`: seluruh aturan `.variant-status*` (100 baris) dihapus, termasuk aturan mobile. Footer dibuat satu baris terpusat (`justify-content: center`, `text-align: center`, padding bawah 14-22 px). Guard dinaikkan ke 8.
- `public/js/variants/_shared.js`: guard 8.
- Dokumentasi: README, laporan ini, addendum spec/plan; gambar `halaman-utama-desktop.png`, `halaman-utama-mobile.png`, `11-varian.png`, `modal-hasil-desktop.png`, `modal-hasil-mobile.png`, `ringkasan-desktop.png`, dan `ringkasan-mobile.png` diperbarui. Storyboard dan hero panggung yang menampilkan footer lama tetap menjadi bukti koreografi; chrome footer terbaru ada di gambar utama, 11 varian, modal, dan ringkasan.
- Tidak ada perubahan backend, API, database, admin, atau varian lain.

### 14.2 Verifikasi

- **Normal 1920×1080:** footer hanya 1 anak, teks "Panitia Undian Fakultas UNJANI", tinggi 42 px; `#variantStatus`, `.variant-status`, `#variantIcon`, `#variantName`, `#variantStatusLabel`, `#variantTag`, `#previewExit` tidak ada; tanpa overflow; idle 0 animasi; Kartu tetap 9 kartu; 0 error.
- **Preview desktop:** label "Mode pratinjau" tetap tampil di header, status panel "Mode pratinjau: coba animasi tanpa mengubah acara.", dan modal "Pratinjau tampilan"; footer tidak lagi memuat tag atau tautan keluar. Tombol Putar/Tarik Kartu berfungsi; modal fokus `resultContinue`; Escape menutup modal dan fokus kembali ke `spinButton`; animasi setelah tutup 0; 0 error.
- **Roda setelah footer mengecil:** footer turun dari 78 menjadi 42 px; panggung Roda menyesuaikan dari 837 menjadi 873 px, bawah panggung 1026, atas footer 1038, plakat bawah 1012; tidak menabrak footer atau panel; tanpa overflow; `scrollHeight = 1080`; idle 0.
- **Mobile 390×844:** footer 36 px, satu baris; `scrollHeight = 1024`; tanpa overflow; reduced motion membuka kartu 229×337 di dalam layar, footer di bawahnya; 0 error.
- **Delapan lebar (1920, 1440, 1280, 1024, 768, 390, 360, 320):** footer satu anak, satu baris terpusat, teks 182-207 px di dalam layar; tanpa elemen status lama; tanpa overflow; idle 0.
- **Ringkasan:** 9 kartu, footer satu baris, desktop dan mobile tanpa overflow; screenshot diperbarui.
- **Guard 8:** sentinel 7 disuntikkan di halaman preview; `ensureChoreographyStyles()` memuat ulang; versi 8, satu panggung, 0 animasi.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` 31 file lulus.

### 14.3 antislop Delivery Gate (lingkup: penghapusan blok footer)

Laporan **scoped** untuk edit satu komponen; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada copy baru; tidak ada em dash.
- **R-03 PASS:** 320-1920 diuji; footer satu baris terpusat, tidak keluar layar; tanpa overflow; kartu dan panggung tetap utuh; mobile 390/360/320 bersih.
- **R-23 PASS:** tidak ada aset baru atau dihapus; ikon varian tetap dipakai di admin.
- **R-24 PASS:** tidak ada tautan navigasi mati; tautan keluar footer dihapus atas permintaan operator, bukan dibiarkan menggantung.
- **R-25 PASS:** teks footer #4F6357 di atas putih 6,45:1.
- **R-26 PASS:** tombol dan modal tetap berfungsi; tidak ada kontrol mati yang tersisa setelah blok dihapus.
- **R-27 PASS:** mode pratinjau tetap jelas lewat status header/panel/modal; state lain tidak berubah.
- **R-32 PASS:** skip link, modal, Escape, dan fokus tidak berubah; tidak ada elemen yang kehilangan nama aksesibel.
- **R-33 PASS:** perubahan di sumber; tanpa skrip patch; salinan kerja dibersihkan.
- **R-35 PASS:** dijalankan; normal, preview, Roda, mobile, ringkasan, dan 8 lebar diuji; 0 error.
- **R-36, R-37, R-38 PASS:** tanpa klaim atau konten karangan; arah visual tetap.
- **R-39 PASS:** tanpa animasi baru atau loop; footer statis; reduced motion tetap; target yang tersisa tetap ≥44 px (tombol, skip link).
- **R-40 PASS:** tanpa media atau skrip baru.
- **Purpose-Gate:** tidak ada teknik visual baru; footer hanya teks identitas panitia. **R-13/R-12 PASS:** glow dan bayangan milik blok yang dihapus ikut hilang; tidak ada pengganti.
- **Liveliness PASS:** fokus tetap pada panggung dan panel; footer menjadi penutup tenang satu baris.
- **Craftsmanship PASS:** C-1 alasan jelas (permintaan operator; footer lebih bersih); C-2 tidak ada kontrol mati; C-3 tidak ada elemen pengisi; C-4 semua lebar/state diuji; C-5 tidak ada data karangan. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30, R-31 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tanpa emoji; footer terbaca; target dan fokus tetap; mobile tanpa overflow; komentar tidak bertambah.

**Blok di luar edit:** halaman utama selain footer, audit bagian 12, Kartu bagian 13, Roda, varian lain, admin, API, database. Guard 8 hanya memaksa reload saat tab lama memuat modul varian.

### 14.4 Deployment

- Yang berubah: `public/index.html`, `public/js/front.js`, `public/variants.css`, `public/js/variants/_shared.js` (guard 8), README, dokumen, dan gambar.
- Server live tidak di-restart. Saat pemeriksaan akhir, event operator berjalan dengan `runId = 7`, `drawn = 6/9`, tampilan aktif **Kartu Terpilih**. State tidak disentuh oleh verifikasi.
- Template admin dan login langsung memakai judul, heading, dan logo baru pada pemuatan berikutnya; diverifikasi di live `/admin/login` (judul "Masuk Admin · Undian Hadiah UNJANI", logo radius 0). Log startup `server.js` baru berubah setelah restart berikutnya.
- Tab lama perlu **muat ulang sekali** untuk menghilangkan footer status; guard 8 memuat ulang otomatis saat tab lama beralih varian. Sesi admin tetap hidup.
- Gate: **PASS** seluruh blok 14.3; tidak ada FAIL.

## 15. Amendemen 2026-12-16: Penghapusan Status "Acara berlangsung" di Header

Permintaan operator: hapus blok `.event-pill` di header (titik status dan tulisan "Acara berlangsung"). Mode antislop tetap **DURING**.

### 15.1 Perubahan

- `public/index.html`: blok `<div class="event-pill" id="eventPill" data-status="loading">` beserta dot dan teks dihapus. Header kini hanya berisi brand.
- `public/js/front.js`: referensi `eventPill` dan `eventPillText`, objek `statePillLabels`, fungsi `updateEventPill()`, dan pemanggilannya dihapus. Status undian tetap di panel kontrol (`#statusText`), status pratinjau di panel dan modal, dan state selesai di ringkasan.
- `public/variants.css`: seluruh aturan `.event-pill*`, keyframes `event-pill-pulse`, aturan mobile `.event-pill`, dan selektor `.event-pill-dot` di aturan reduced-motion/Roda dihapus. Guard dinaikkan ke 9.
- `public/js/variants/_shared.js`: guard 9.
- Dokumentasi: README, laporan ini, addendum spec/plan; gambar `halaman-utama-desktop.png`, `halaman-utama-mobile.png`, `11-varian.png`, `modal-hasil-desktop.png`, `modal-hasil-mobile.png`, `ringkasan-desktop.png`, dan `ringkasan-mobile.png` diperbarui. Storyboard dan hero panggung yang menampilkan header lama tetap menjadi bukti koreografi; chrome terbaru ada di gambar utama, 11 varian, modal, dan ringkasan.
- Tidak ada perubahan backend, API, database, admin, atau varian lain.

### 15.2 Verifikasi

- **Normal 1920×1080:** header hanya 1 anak (brand), tinggi 109 px, tanpa overflow; `#eventPill`, `.event-pill`, `#eventPillText` tidak ada; teks "Acara berlangsung" tidak ada di body; status panel "Tekan Tarik Kartu untuk membuka dek."; Kartu tetap 9 kartu; footer satu baris; tanpa overflow; idle 0 animasi; 0 error.
- **Preview desktop:** tanpa pill; status panel "Mode pratinjau: coba animasi tanpa mengubah acara."; tombol Tarik Kartu berfungsi; modal fokus `resultContinue`; Escape menutup modal dan fokus kembali ke `spinButton`; animasi setelah tutup 0; 0 error.
- **Draft:** tanpa pill; status "Menunggu panitia memulai undian."; tombol nonaktif; 0 animasi; 0 error.
- **Selesai:** tidak ada teks "Acara selesai" di header; ringkasan 9 kartu tampil; footer satu baris; tanpa overflow; 0 animasi; 0 error.
- **Roda:** panggung 873 px, footer di bawahnya; header 109 px; tanpa pill; tanpa overflow; idle 0.
- **Mobile 390/360/320:** header hanya brand; brand 350/320/280 px di dalam layar tanpa overflow; footer satu baris; tanpa pill; `scrollHeight` 1024/1016/1006; 0 error.
- **1440, 1280, 1024, 768:** header hanya 1 anak, tinggi 106/101/91/82 px, tanpa overflow; tanpa pill; tanpa overflow horizontal; idle 0.
- **Guard 9:** sentinel 8 disuntikkan di halaman preview; `ensureChoreographyStyles()` memuat ulang; versi 9, satu panggung, 0 animasi, tanpa pill.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` 31 file lulus.

### 15.3 antislop Delivery Gate (lingkup: penghapusan status di header)

Laporan **scoped** untuk edit satu komponen; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada copy baru; tidak ada em dash; teks "Acara berlangsung" hilang.
- **R-03 PASS:** 320-1920 diuji; header hanya brand, tidak overflow; tanpa overflow horizontal; mobile 390/360/320 bersih.
- **R-23 PASS:** tidak ada aset baru atau dihapus.
- **R-24 PASS:** tidak ada tautan navigasi yang berubah.
- **R-25 PASS:** tidak ada teks baru; brand tetap memakai kontras yang sudah lolos.
- **R-26 PASS:** tombol, modal, Escape, skip link tetap berfungsi; tidak ada kontrol mati.
- **R-27 PASS:** draft, running, selesai, preview, dan error tetap memiliki pesan di panel/modal/ringkasan; mode pratinjau tetap jelas tanpa pill.
- **R-32 PASS:** fokus, Escape, skip link tidak berubah.
- **R-33 PASS:** perubahan di sumber; tanpa skrip patch; salinan kerja dibersihkan.
- **R-35 PASS:** dijalankan; normal, draft, selesai, preview, Roda, mobile, guard; 0 error.
- **R-36, R-37, R-38 PASS:** tanpa klaim atau konten karangan; arah visual tetap.
- **R-39 PASS:** tanpa animasi baru atau loop; elemen yang dihapus justru menghilangkan titik status; reduced motion tetap; target tersisa tetap ≥44 px.
- **R-40 PASS:** tanpa media atau skrip baru.
- **Purpose-Gate:** tidak ada teknik visual baru; menghapus status duplikat di header menyisakan satu sumber status di panel kontrol. **R-09 PASS:** badge/status dekoratif di header hilang; status yang tersisa di panel dan modal membawa informasi nyata. **R-13 PASS:** glow dot status ikut hilang; tidak ada pengganti.
- **Liveliness PASS:** fokus tetap pada panggung dan panel; header menjadi identitas brand yang tenang. Satu status utama di panel, bukan dua.
- **Craftsmanship PASS:** C-1 alasan jelas (permintaan operator; menghindari status ganda); C-2 tidak ada kontrol mati; C-3 tidak ada elemen pengisi; C-4 semua state/lebar diuji; C-5 tidak ada data karangan. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30, R-31 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tanpa emoji; header terbaca; target dan fokus tetap; mobile tanpa overflow; komentar tidak bertambah.

**Blok di luar edit:** halaman utama selain header, audit bagian 12, footer bagian 14, Kartu bagian 13, Roda, varian lain, admin, API, database. Guard 9 hanya memaksa reload saat tab lama memuat modul varian.

### 15.4 Deployment

- Yang berubah: `public/index.html`, `public/js/front.js`, `public/variants.css`, `public/js/variants/_shared.js` (guard 9), README, dokumen, dan gambar.
- Server live tidak di-restart. Saat pemeriksaan akhir, event operator berjalan dengan `runId = 7`, `drawn = 6/9`, tampilan aktif **Kartu Terpilih**. State tidak disentuh oleh verifikasi.
- Tab lama perlu **muat ulang sekali** untuk menghilangkan status header; guard 9 memuat ulang otomatis saat tab lama beralih varian. Sesi admin tetap hidup.
- Gate: **PASS** seluruh blok 15.3; tidak ada FAIL.

## 16. Amendemen 2026-12-16: Identitas "Undian Hadiah UNJANI", Footer ©, dan Logo Tanpa Card

Permintaan operator: isi footer dengan "© Universitas Jenderal Achmad Yani", lepas card dari logo `.brand-logo` sehingga tampil logo saja, dan ganti "UNDIAN FAKULTAS UNJANI" menjadi "UNDIAN HADIAH UNJANI". Mode antislop tetap **DURING**.

### 16.1 Perubahan

- **Footer:** `public/index.html` mengganti teks footer menjadi `© Universitas Jenderal Achmad Yani`; footer tetap satu baris terpusat.
- **Nama aplikasi:** "Undian Fakultas UNJANI" → "Undian Hadiah UNJANI" di:
  - `public/index.html`: `<title>`, eyebrow boot, H1 header;
  - `public/js/front.js`: `document.title`;
  - varian: `domino.js` (plakat penutup), `kartu.js` (footer wajah kartu), `marmer.js` (teks kanvas), `nota.js` (kepala nota), `tipografi.js` (cincin teks);
  - `views/admin.ejs` dan `views/login.ejs`: title dan heading brand;
  - `server.js`: log startup;
  - `tests/integration.test.js`: assertion judul;
  - README dan dokumen ini.
- **Logo tanpa card:** `public/style.css` menghapus `border-radius`, `background: #fff`, dan `box-shadow` dari `.brand-logo`; menambahkan `mix-blend-mode: multiply` agar latar putih PNG logo menyatu dengan halaman. Override radius di `.front-v2 .brand-logo`, `.login-brand .brand-logo`, dan `.admin-brand .brand-logo` dihapus. File logo tidak berubah; tidak ada aset baru. Logo boot screen (`.boot-logo`) tetap memakai bingkai layarnya sendiri karena bukan `.brand-logo`.
- **Guard:** `--choreo-version: 10`; `_shared.js` guard 10.
- **Dokumentasi:** README, laporan ini, addendum spec/plan; gambar `halaman-utama-desktop.png`, `halaman-utama-mobile.png`, `11-varian.png`, `modal-hasil-desktop.png`, `modal-hasil-mobile.png`, `ringkasan-desktop.png`, `ringkasan-mobile.png`, dan `admin-tampilan.png` diperbarui. Storyboard dan hero panggung lama masih memuat nama/footer lama; chrome terbaru ada di gambar utama, 11 varian, modal, ringkasan, dan admin.
- Tidak ada perubahan backend, API, database, atau alur undian.

### 16.2 Verifikasi

- **Desktop 1920:** judul "Undian Hadiah UNJANI - Kartu Terpilih"; H1 "UNDIAN HADIAH UNJANI"; eyebrow boot "Undian Hadiah UNJANI"; footer "© Universitas Jenderal Achmad Yani"; tidak ada "Undian Fakultas" atau "Panitia Undian" di body; header 109 px tanpa overflow; 9 kartu; idle 0 animasi; tanpa overflow.
- **Logo:** 62×62 px di header; `background-color: rgba(0, 0, 0, 0)`, `border-radius: 0px`, `box-shadow: none`, `mix-blend-mode: multiply`. Di admin 44×44 px dengan properti sama. Latar putih logo menyatu dengan halaman; crest tetap terbaca.
- **Login dan admin:** login "Masuk Admin · Undian Hadiah UNJANI", brand "UNDIAN HADIAH UNJANI"; admin "Dashboard Admin · Undian Hadiah UNJANI", H1 "UNDIAN HADIAH UNJANI"; tidak ada nama lama; logo tanpa card.
- **Varian:** Kartu, Domino, Nota, dan Tipografi memuat "Undian Hadiah UNJANI" dan tidak lagi memuat "Undian Fakultas"; Marmer diubah di sumber; 11-varian menampilkan nama baru di seluruh ubin.
- **Mobile 390:** H1 "UNDIAN HADIAH UNJANI", footer 211 px di x 90-300, brand 350 px tanpa overflow; `scrollHeight = 1024`; tanpa overflow horizontal; idle 0. Logo tampil tanpa kotak putih.
- **Tujuh lebar tambahan (1440, 1280, 1024, 768, 390, 360, 320):** H1 dan footer baru; footer 211-227 px selalu di dalam layar; header tanpa overflow; tanpa overflow horizontal; idle 0. Di 320 px footer berada di x 55-265.
- **Ringkasan:** 9 kartu; H1 "UNDIAN HADIAH UNJANI"; footer ©; tanpa nama lama; desktop dan mobile tanpa overflow.
- **Guard 10:** sentinel 9 disuntikkan di halaman preview; reload otomatis; versi 10, satu panggung, H1 baru, 0 animasi.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` 31 file lulus.

### 16.3 antislop Delivery Gate (lingkup: identitas, footer, logo)

Laporan **scoped** untuk edit identitas; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada em dash di copy baru; footer memakai ©; "Undian Hadiah UNJANI" konsisten.
- **R-03 PASS:** 320-1920 diuji; H1 baru lebih pendek; footer 211 px di dalam layar; logo tidak overflow; tanpa overflow horizontal.
- **R-23 PASS:** tidak ada aset baru; file logo yang sama dipakai ulang; card hanya dilepas lewat CSS.
- **R-24 PASS:** tidak ada tautan navigasi yang berubah.
- **R-25 PASS:** brand, H1, dan footer tetap memakai warna yang sudah lolos kontras; logo adalah gambar merek.
- **R-26 PASS:** kontrol tetap berfungsi; perubahan hanya teks dan gaya logo.
- **R-27 PASS:** state tidak berubah; judul/heading baru konsisten di semua state.
- **R-32 PASS:** fokus, skip link, modal, Escape tidak berubah.
- **R-33 PASS:** perubahan di sumber; tanpa skrip patch; salinan kerja dibersihkan.
- **R-35 PASS:** dijalankan; halaman utama, preview, admin, login, varian, ringkasan, 8 lebar; 0 error.
- **R-36, R-38 PASS:** tidak ada klaim atau data karangan; © menyebut institusi yang benar.
- **R-37 PASS:** arah visual tetap; perubahan mengikuti permintaan operator.
- **R-39 PASS:** tanpa animasi atau loop baru; logo statis; reduced motion tetap.
- **R-40 PASS:** tanpa media atau skrip baru; file logo sama.
- **Purpose-Gate:** logo adalah identitas institusi (R-04 relevan); melepas card membuat logo menjadi tanda identitas, bukan komponen dekoratif. **R-12 PASS:** bayangan card logo dihapus; tidak ada bayangan pengganti. **R-13 PASS:** tidak ada glow baru. **R-01 PASS:** palet hijau-emas tetap. **R-06 PASS:** Sora/DM Sans/IBM Plex Mono tetap.
- **Liveliness PASS:** header menjadi brand + logo telanjang; fokus tetap pada panggung; footer satu baris ©; nama baru lebih langsung menyebut hadiah.
- **Craftsmanship PASS:** C-1 alasan jelas (permintaan operator; identitas lebih ringkas); C-2 tidak ada kontrol mati; C-3 tidak ada elemen pengisi; C-4 semua lebar/state diuji; C-5 © adalah fakta institusi. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30, R-31 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** logo terbaca tanpa kotak; teks © dan H1 muat; tanpa emoji; fokus dan target tetap; mobile tanpa overflow; komentar tidak bertambah.

**Blok di luar edit:** alur undian, panggung, modal, ringkasan, login flow, endpoint, database. Guard 10 hanya memaksa reload saat tab lama memuat modul varian.

### 16.4 Deployment

- Yang berubah: `public/index.html`, `public/style.css`, `public/variants.css`, `public/js/front.js`, `public/js/variants/_shared.js`, `public/js/variants/{domino,kartu,marmer,nota,tipografi}.js`, `views/admin.ejs`, `views/login.ejs`, `server.js`, `tests/integration.test.js`, README, dokumen, dan gambar.
- Server live tidak di-restart. Saat pemeriksaan akhir, event operator berjalan dengan `runId = 7`, `drawn = 6/9`, tampilan aktif **Kartu Terpilih**. State tidak disentuh oleh verifikasi.
- Tab lama perlu **muat ulang sekali** untuk memuat nama, footer, dan logo baru; guard 10 memuat ulang otomatis saat tab lama beralih varian. Sesi admin tetap hidup.
- Gate: **PASS** seluruh blok 16.3; tidak ada FAIL.

## 17. Amendemen 2026-12-16: Efek Suara Roda/Kartu dan Panel Ringkas "Undian ke-1 dari 9"

Permintaan operator: tambahkan efek suara pada Roda Undian dan Kartu Terpilih; buat "Undian ke-1 dari 9" di panel kanan menjadi satu baris kecil dengan nama fakultas pemenang di bawahnya. Operator memilih opsi **Panel kanan saja** saat diklarifikasi. Mode antislop tetap **DURING**.

### 17.1 Efek suara

- **Modul baru `public/js/sound.js`:** sintesis Web Audio API lokal, tanpa file audio atau aset baru. AudioContext dibuat malas hanya setelah gestur pengguna (klik tombol atau toggle suara); tidak ada autoplay saat halaman dimuat.
- **Roda Undian:** sapuan angin saat roda mengencang, derak tik yang makin melambat mengikuti putaran, hentakan kunci saat penunjuk mendarat, lalu lonceng dan percikan saat plakat hasil naik. Reduced motion memutar lonceng singkat.
- **Kartu Terpilih:** tap tumpukan, sapuan melebar, enam tik riffle pada tiga lintasan kocok, sapuan saat kartu berterbangan, lonceng kecil saat kartu terpilih, bunyi kartu terbuka, lonceng nama, dan ting hadiah. Reduced motion memutar lonceng singkat.
- **Kontrol suara:** tombol 44 px "Suara aktif / Suara mati" (ikon speaker dan speaker-x) di panel, hanya tampil saat varian aktif Roda atau Kartu. Tombol memakai `aria-pressed`, `aria-label` dinamis, fokus terlihat 3 px emas, dan tersimpan di `localStorage` (`undian-sound`). Saat dimatikan, seluruh node aktif dan terjadwal dihentikan dan AudioContext dijeda; saat dinyalakan kembali, konteks dilanjutkan.
- **Varian lain:** tidak memiliki tombol suara dan tidak membuat AudioContext; tidak ada bunyi.
- **Volume:** master 0,9 dengan compressor; setiap cue memakai gain rendah (0,02-0,19); tidak ada klip atau ketukan keras.
- **Siklus hidup:** `stopCues()` dipanggil saat reset, tutup modal, ganti varian, dan destroy; bunyi tidak berlanjut setelah panggung selesai.

### 17.2 Panel ringkas

- Blok besar `UNDIAN KE- / 1 / DARI 9` diganti satu baris kecil `Undian ke-1 dari 9` (nomor emas, teks muted, `white-space: nowrap`). Di kanan baris ada tombol suara. Perilaku nama pemenang di panel ini kemudian diganti pada bagian 18: nama di bawah baris adalah Unit Kerja giliran berikutnya, bukan pemenang ronde sebelumnya.
- Di bawah baris, `#roundFaculty` menampilkan nama fakultas pemenang setelah undian selesai; sebelum hasil diketahui elemen disembunyikan.
- Perilaku nomor: sebelum undian pertama `Undian ke-1 dari 9`; saat tombol ditekan, nomor maju ke ronde yang sedang diundi dan nama dikosongkan; setelah hasil, nomor tetap pada ronde yang selesai dan nama pemenang muncul. Setelah modal ditutup, pasangan nomor + nama tetap tampil sampai undian berikutnya dimulai. Saat ronde berikutnya ditekan, nomor maju dan nama dikosongkan.
- Sinkronisasi: jika state berubah dari tab lain, undo, reset, atau event selesai, nama lama dibuang bila tidak cocok dengan `drawn`; setelah muat ulang halaman, nama disembunyikan karena belum ada hasil di sesi itu. Mode pratinjau menampilkan "Fakultas Contoh".
- Tata letak: panel tumbuh 31 px saat nama tampil (424 → 455 px di 1920); stage Roda/Kartu menyesuaikan lewat observer; tidak ada tabrakan panel, plakat, atau footer.

### 17.3 Perubahan file

- Baru: `public/js/sound.js`.
- Diubah: `public/index.html` (round block, tombol suara, ikon inline), `public/js/front.js` (impor suara, toggle, prime, stopCues, `lastWinner`, `setRoundLine`, `beginRoundDisplay`, renderProgress/renderState, alur preview dan nyata), `public/style.css` (gaya round line/faculty/sound toggle; aturan blok besar lama dihapus), `public/js/variants/index.js` (`sound: true` untuk Roda dan Kartu), `public/js/variants/roda.js` (cue suara), `public/js/variants/kartu.js` (cue suara), `public/variants.css` + `_shared.js` (guard 11), README, dokumen, dan gambar.
- Tidak ada perubahan backend, API, database, admin, atau alur undian.

### 17.4 Verifikasi

- **Audio (instrumentasi `createOscillator`/`createBufferSource`):**
  - Roda idle: 0 oscillator, 0 buffer, 0 AudioContext. Setelah klik 900 ms: 36 oscillator, 36 buffer, 1 konteks; saat modal: 46/41. Toggle: `aria-pressed=false`, label "Suara mati", `localStorage=off`; putaran saat mute tidak menambah node (46/41 tetap); setelah reload preferensi mati bertahan (0 audio); dinyalakan kembali: label "Suara aktif", `localStorage=on`.
  - Kartu idle: 0/0/0; setelah klik 900 ms: 15 oscillator, 19 buffer, 1 konteks; saat modal 28/21.
  - Bola: toggle tersembunyi; idle dan putaran 0 audio, 0 konteks.
  - Reduced motion Kartu: 6 oscillator (lonceng singkat), 1 konteks.
  - Semua 0 error.
- **Tombol suara:** 110×44 px (103×44 di 320-390), terlihat di Roda dan Kartu, tersembunyi di varian lain; keyboard: Tab pertama skip link, Tab kedua tombol suara, fokus 3 px emas, Enter mengganti "Suara mati"/"Suara aktif".
- **Panel (alur nyata Kartu, 2 undian):** awal "Undian ke-1 dari 9", nama tersembunyi, tinggi baris 20 px, `nowrap`, tombol 110×44, tanpa overflow. Setelah undian 1 dan modal ditutup: "Undian ke-1 dari 9" + "Fakultas Kedokteran" (baris bawah 418, nama atas 436); panel 455 px. Saat undian 2 dimulai: "Undian ke-2 dari 9", nama tersembunyi; setelah selesai: "Undian ke-2 dari 9" + "Fakultas Kedokteran Gigi". Status kembali "Tekan Tarik Kartu untuk membuka dek."; tanpa overflow; `scrollHeight = 1080`.
- **Roda setelah nama tampil:** panggung 873 px; panel 455 px; plakat bawah 1037, tepi atas footer 1038; tidak ada tabrakan panel/plakat/footer; `scrollHeight = 1080`; tanpa overflow.
- **Mobile 390 reduced:** baris "Undian ke-1 dari 9" satu baris; tombol 103×44; nama "Fakultas Contoh" tepat di bawah baris; tanpa overflow; `scrollHeight = 1014`.
- **Tujuh lebar (1440, 1280, 1024, 768, 390, 360, 320):** baris 113-120×18-19 px, satu baris; `round-head` tinggi 44 px tanpa overflow; tombol 103-107×44; tanpa overflow horizontal.
- **Guard 11:** sentinel 10 disuntikkan; reload otomatis; versi 11, satu panggung, baris "Undian ke-1 dari 9", tombol suara tampil, 0 animasi.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan tree live; `npm audit --omit=dev` 0 vulnerability; `node --check` 31 file lulus.
- **Screenshot:** `halaman-utama-desktop.png`, `halaman-utama-mobile.png`, `11-varian.png`, `roda-undian.png`, `kartu-terpilih.png`, dan `modal-hasil-desktop.png` diperbarui. Storyboard dan hero lain yang masih menampilkan panel lama tetap menjadi bukti koreografi; chrome panel terbaru ada di gambar utama, 11 varian, serta hero Roda dan Kartu.

### 17.5 antislop Delivery Gate (lingkup: suara Roda/Kartu dan panel ringkas)

Laporan **scoped** untuk dua perubahan; blok di luar edit tidak berubah.

- **R-02 PASS:** copy baru tanpa em dash; label "Suara aktif", "Suara mati", "Undian ke-1 dari 9" jelas.
- **R-03 PASS:** 320-1920 diuji; baris satu baris, tombol 44 px, nama muat di panel; tanpa overflow; Roda/Kartu tidak terpotong; panel tumbuh 31 px dan layout menyesuaikan.
- **R-17 PASS:** angka undian dari state; nama fakultas dari pemenang nyata; mode pratinjau memakai data contoh yang berlabel pratinjau.
- **R-23 PASS:** tanpa file audio atau aset baru; bunyi disintesis; ikon speaker inline SVG; logo dan aset lain tidak berubah.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** teks baris muted 6,45:1, nama fakultas 15,42:1, tombol suara 15,42:1 (mati 6,45:1), fokus 5,33:1.
- **R-26 PASS:** toggle suara benar-benar mematikan dan menyalakan bunyi; tombol putar/modal tetap berfungsi; toggle hanya tampil saat ada bunyi, jadi tidak ada kontrol mati.
- **R-27 PASS:** state idle, draft, selesai, preview, dan error tetap jelas; sebelum hasil nama disembunyikan; setelah hasil nama tampil.
- **R-32 PASS:** tombol suara native, fokus terlihat, `aria-pressed`, label dinamis; Tab dan Enter diuji; modal, Escape, skip link tidak berubah.
- **R-33 PASS:** perubahan di sumber; tanpa skrip patch; salinan kerja dibersihkan.
- **R-35 PASS:** dijalankan; preview Roda/Kartu/Bola, reduced motion, dua undian nyata, tujuh lebar, guard; 0 error.
- **R-36, R-37, R-38 PASS:** tanpa klaim atau data karangan; arah visual tetap; nama pemenang nyata.
- **R-39 PASS:** tanpa animasi atau loop baru; suara tidak autoplay; ditenagai gestur; berhenti saat reset/modal tutup/ganti varian; reduced motion mendapat lonceng singkat; gerak tetap di bawah 5 detik.
- **R-40 PASS:** tanpa media atau skrip pihak ketiga; Web Audio API native.
- **Purpose-Gate:** suara memperkuat momen seremoni (R-01/R-19): tik roda dan riffle kartu mengikuti gerak nyata, lonceng menandai hasil; bukan bunyi hias acak. Toggle adalah kontrol nyata (R-09), bukan badge dekoratif. **R-12/R-13 PASS:** tidak ada bayangan atau glow baru; panel tetap datar; tombol suara memakai border tipis fungsional. **R-06 PASS:** tipografi tetap. **R-08 PASS:** panah tetap hanya di tombol aksi utama.
- **Liveliness PASS:** panel kini lebih tenang: satu baris nomor, nama pemenang yang jelas, tombol suara kecil; panggung tetap fokus; suara menambah ritme tanpa mengubah visual.
- **Craftsmanship PASS:** C-1 alasan tiap cue dan tata letak tertulis; C-2 semua kontrol berfungsi; C-3 tidak ada elemen pengisi; C-4 semua state/lebar/audio diuji; C-5 data nyata. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30, R-31 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tombol 44 px, fokus 3 px emas, `aria-pressed`, label state; tanpa emoji; suara bisa dimatikan dan diingat; baris tidak membungkus; nama panjang muat; mobile tanpa overflow; komentar secukupnya.

**Blok di luar edit:** alur undian, modal, ringkasan, varian lain, admin, API, database. Guard 11 hanya memaksa reload saat tab lama memuat modul varian.

### 17.6 Deployment

- Yang berubah: `public/js/sound.js` (baru), `public/index.html`, `public/js/front.js`, `public/style.css`, `public/variants.css`, `public/js/variants/{_shared,index,roda,kartu}.js`, README, dokumen, dan gambar.
- Server live tidak di-restart. Sebelum deployment, operator memulai event baru: `runId = 8`, `drawn = 0/9`, tampilan aktif **Kartu Terpilih**. State tidak disentuh oleh verifikasi.
- Tab lama perlu **muat ulang sekali** untuk memuat tombol suara, panel ringkas, dan bunyi; guard 11 memuat ulang otomatis saat tab lama beralih varian. Suara default aktif dan dapat dimatikan lewat tombol "Suara aktif". Sesi admin tetap hidup.
- Gate: **PASS** seluruh blok 17.5; tidak ada FAIL.

## 18. Amendemen 2026-12-16: Unit Kerja Giliran Berikutnya di Panel (nextUnit)

Operator menunjukkan titik progres dengan dua titik selesai dan titik ketiga aktif, lalu meminta di atas titik itu ditampilkan Unit Kerja yang **giliran Tarik Kartu**, bukan pemenang ronde sebelumnya. Diklarifikasi bahwa acara berjalan di satu perangkat, satu acara, pada jam yang sama, tanpa akses lain; orang dari fakultas tersebut akan maju menekan tombol. Panel karena itu menampilkan Unit Kerja giliran berikutnya. Mode antislop tetap **DURING**.

### 18.1 Perubahan

- **Server `src/draw.js`:**
  - `getPublicState()` menambahkan `nextUnit`: Unit Kerja assignment berikutnya yang belum diundi saat status `running`; `null` saat `draft` atau `finished`.
  - `spin()` mengembalikan `nextUnit`: Unit Kerja giliran setelah pemenang ronde ini; `null` setelah undian terakhir.
  - Hanya **Unit Kerja** yang dikirim. Nama peserta, hadiah, tahun, prewinner, urutan penuh, dan assignment lain tetap tidak dikirim ke publik. Unit Kerja pemenang ronde berikutnya memang terlihat lebih awal; ini keputusan operator untuk acara satu perangkat dan dicatat di README bagian Keamanan, Privasi, dan Limitasi.
- **Kebijakan privasi berubah secara sengaja:** sebelumnya README dan test menjamin tidak ada Unit Kerja sebelum giliran spin. Sekarang satu-satunya Unit Kerja yang dikirim sebelum spin adalah `nextUnit` untuk panel panggilan. Test privasi diperbarui: bentuk state dikunci ke `status`, `drawn`, `total`, `runId`, `variant`, `nextUnit`; `nextUnit` harus sama dengan Unit Kerja giliran berikutnya; Nama peserta, tahun, dan Unit Kerja lain tidak boleh ada.
- **Front `public/js/front.js`:**
  - `state.nextUnit` diisi dari `/api/state` dan respons `/api/spin`; mode pratinjau memakai "Fakultas Contoh" yang berlabel pratinjau.
  - `renderProgress()` selalu menampilkan ronde berikutnya (`drawn + 1`) dan `state.nextUnit` di bawah baris "Undian ke-N dari 9". Logika `lastWinner` dan nama pemenang di panel dihapus.
  - Saat tombol ditekan, panel tetap menampilkan ronde dan Unit Kerja yang sedang maju selama animasi dan modal. Setelah modal ditutup, `renderState()` memakai `drawn + 1` dan `nextUnit` dari respons spin, sehingga panel maju ke giliran berikutnya dan titik progres ikut sejajar.
  - Sinkronisasi tab lain, undo, reset, dan selesai memakai `nextUnit` dari state terbaru; undo menampilkan kembali Unit Kerja yang dibatalkan; reset/draft menyembunyikan nama; event selesai menampilkan ringkasan.
  - Guard 12; `sound.js` dan koreografi varian tidak berubah.
- **Dokumentasi:** README (alur, keamanan, privasi, limitasi, keputusan desain), laporan ini, addendum spec/plan, dan gambar `halaman-utama-desktop.png`, `halaman-utama-mobile.png`, `11-varian.png`, `kartu-terpilih.png`, `roda-undian.png`, `modal-hasil-desktop.png` diperbarui.

### 18.2 Verifikasi server dan test

- `npm test`: **35/35 lulus** di salinan kerja dan tree live; `npm audit --omit=dev`: 0 vulnerability; `node --check` 32 file lulus.
- Test state publik: `nextUnit = EXPECTED_UNITS[0]` saat mulai; kunci state tepat enam; Nama peserta dan tahun tidak ada; Unit Kerja lain tidak ada.
- Test urutan 9 undian: `nextUnit` mengikuti `EXPECTED_UNITS[i + 1]`; `null` pada undian terakhir.
- Test API spin: `nextUnit = EXPECTED_UNITS[1]` setelah undian pertama; kunci payload `drawn`, `finished`, `nextUnit`, `total`, `winner`; Nama peserta tidak ada.
- Test undo: setelah undian ke-9 dibatalkan, `getPublicState().nextUnit` kembali ke `EXPECTED_UNITS[8]`; putar ulang menghasilkan `nextUnit = null`.
- Test draft dan selesai: `nextUnit = null`; test tampilan admin dan aset front tetap lulus.

### 18.3 Verifikasi browser (salinan kerja, data uji)

- **Alur nyata Kartu, 1920:**
  - Awal: "Undian ke-1 dari 9" + "Fakultas Kedokteran" (= `nextUnit`), titik ke-1 aktif, tombol "Tarik Kartu" aktif, suara aktif, panel 455 px, tanpa overflow.
  - Saat undian ke-1 berjalan dan modal terbuka: panel tetap "Undian ke-1 dari 9" + "Fakultas Kedokteran"; titik ke-1 aktif.
  - Setelah modal ditutup: "Undian ke-2 dari 9" + "Fakultas Kedokteran Gigi" (= `nextUnit` berikutnya), titik ke-1 selesai dan titik ke-2 aktif; status kembali "Tekan Tarik Kartu untuk membuka dek."
  - Undian ke-2: panel tetap ronde 2 + "Fakultas Kedokteran Gigi" selama animasi; setelah modal ditutup: "Undian ke-3 dari 9" + "Fakultas Ilmu Sosial dan Ilmu Politik" (= `nextUnit`), titik ke-3 aktif.
  - Di semua keadaan, `round == currentRound` pada titik, dan nama di bawah baris sama dengan `nextUnit` dari `/api/state`.
- **Roda pratinjau:** "Undian ke-1 dari 9" + "Fakultas Contoh"; audio idle 0, saat putar 36 oscillator + 36 buffer; panggung 873 px, plakat bawah 1037, footer atas 1038, tidak ada tabrakan panel/plakat/footer; `scrollHeight = 1080`.
- **Kartu pratinjau:** audio idle 0, saat tarik 15 oscillator + 19 buffer; setelah modal ditutup panel tetap "Undian ke-1 dari 9" + "Fakultas Contoh".
- **Mobile 390 (alur nyata ronde 3):** "Undian ke-3 dari 9" + "Fakultas Ilmu Sosial dan Ilmu Politik" satu baris di panel 338 px; tombol suara 44 px; tanpa overflow; `scrollHeight = 1012`.
- **Tujuh lebar (1440, 1280, 1024, 768, 390, 360, 320) pada ronde 3:** semua menampilkan "Undian ke-3 dari 9" + FISIP; nomor = titik aktif ke-3; FISIP satu baris pada 390-1440 dan dua baris pada 360/320; tidak ada overflow pada `round-head` maupun halaman; `scrollHeight` 900-1042 sesuai tinggi.
- **Guard 12:** sentinel 11 disuntikkan; reload otomatis; versi 12, satu panggung, baris ronde 3 + FISIP, 0 animasi.
- **Undo dan reset lewat admin:** setelah undo, halaman publik tersinkron ke "Undian ke-2 dari 9" + "Fakultas Kedokteran Gigi" dengan titik ke-2 aktif; setelah reset, status draft, "Undian ke-1 dari 9", nama tersembunyi, tombol nonaktif, `nextUnit = null`.
- **Error:** 0 page error dan 0 console error.

### 18.4 antislop Delivery Gate (lingkup: panel giliran dan `nextUnit`)

Laporan **scoped** untuk perubahan panel dan data giliran; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada em dash di copy baru; "Undian ke-3 dari 9" dan nama Unit Kerja langsung; tanpa label tambahan yang mengulang.
- **R-03 PASS:** 320-1920 diuji; FISIP dua baris di 320/360 tanpa melimpah; tombol suara tetap 44 px; tanpa overflow; panel tumbuh mengikuti nama, stage menyesuaikan.
- **R-17 PASS:** nama giliran berasal dari assignment nyata di server; mode pratinjau memakai "Fakultas Contoh" yang berlabel pratinjau.
- **R-23 PASS:** tanpa aset baru.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** teks baris muted 6,45:1, nama fakultas 15,42:1, tombol suara 15,42:1/6,45:1.
- **R-26 PASS:** tombol "Tarik Kartu"/"Putar" tetap berfungsi; nama giliran berganti setelah modal ditutup; sinkronisasi undo/reset berjalan; tidak ada kontrol mati.
- **R-27 PASS:** state draft (tanpa nama, tombol nonaktif), running (nama tampil), selesai (ringkasan), pratinjau ("Fakultas Contoh"), dan error tetap ditangani; `nextUnit` null menyembunyikan nama.
- **R-32 PASS:** tidak ada kontrol baru; tombol suara native dengan fokus terlihat; perpindahan fokus modal/Escape tidak berubah.
- **R-33 PASS:** perubahan langsung di sumber; test privasi diperbarui secara sengaja; salinan kerja dibersihkan.
- **R-35 PASS:** test 35/35, preview Roda/Kartu, dua undian nyata, tujuh lebar, guard 12, undo/reset, live.
- **R-36, R-38 PASS:** tidak ada klaim atau data karangan; README dan laporan ini menyatakan terus terang bahwa `nextUnit` memperlihatkan Unit Kerja pemenang ronde berikutnya lebih awal dan fitur ini untuk acara satu perangkat; limitasi dicatat.
- **R-37 PASS:** arah visual tetap; panel tidak menambah label atau dekorasi.
- **R-39 PASS:** tidak ada animasi baru; nomor tetap pop singkat yang sudah ada; reduced motion tidak berubah; suara tetap dapat dimatikan.
- **R-40 PASS:** tanpa media atau skrip baru.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: nama di bawah nomor dan di atas titik adalah Unit Kerja yang akan maju menekan tombol, sehingga operator dan orang yang dipanggil melihat giliran yang sama dengan titik aktif. **R-12/R-13 PASS:** tidak ada bayangan atau glow baru. **R-06 PASS:** tipografi tetap. **R-08 PASS:** panah tidak berubah.
- **Liveliness PASS:** panel tetap satu fokus: nomor kecil, nama Unit Kerja yang jelas, titik yang sejajar; tidak ada elemen pengisi.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 semua kontrol berfungsi; C-3 tidak ada bagian pengisi; C-4 semua state/lebar/undo/reset diuji; C-5 data nyata. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** nama panjang muat; fokus dan target tetap; tanpa emoji; mobile tanpa overflow; test privasi dan kode diperbarui; tidak ada patch script.

**Blok di luar edit:** koreografi 11 varian, suara, modal, ringkasan, admin, login, database, dan alur spin.

### 18.5 Deployment dan restart server

- Perubahan yang di-deploy: `src/draw.js`, `public/js/front.js`, `public/variants.css`, `public/js/variants/_shared.js`, `tests/integration.test.js`, README, dokumen, dan gambar.
- **Restart server live diperlukan** karena `/api/state` dan `/api/spin` berubah. Sebelum restart, event operator berjalan di `runId = 8`, `drawn = 2/9`, tampilan **Kartu Terpilih**. State disimpan di MySQL; restart tidak menghapus peserta, prewinner, assignment, draw, atau audit.
- **Restart dilakukan sekali** setelah file di-deploy: proses lama berhenti, port 3000 bebas, server baru berjalan. State sesudah restart identik: `runId = 8`, `drawn = 2/9`, `variant = 'kartu'`, `nextUnit = 'Fakultas Teknik'`. Query baca-saja ke database mengonfirmasi assignment berikutnya: giliran 3 `Fakultas Teknik`, giliran 4 `Fakultas Psikologi`; `nextUnit` sama dengan giliran 3.
- Konsekuensi restart: sesi admin di memori proses berakhir, sehingga operator perlu login ulang bila membuka `/admin`. Halaman `/admin/login` tetap tersaji normal. Layar depan tetap berjalan dan polling menyambung kembali; tab lama perlu **muat ulang sekali** untuk memuat `nextUnit` dan guard 12. Guard 12 juga memuat ulang otomatis saat tab lama beralih varian. Tombol tetap dapat dipakai untuk undian berikutnya setelah halaman dimuat ulang.
- **Live check sesudah restart:** desktop 1920 menampilkan "Undian ke-3 dari 9" + "Fakultas Teknik", titik ke-3 aktif, tombol "Suara aktif" 44 px, panel 541×455, tanpa overflow, idle 0 animasi; mobile 390 menampilkan pasangan yang sama, panel 358×338, `scrollHeight = 1012`, tanpa overflow. Pratinjau Kartu dengan guard 11 disuntikkan memuat ulang otomatis ke versi 12, menampilkan "Undian ke-1 dari 9" + "Fakultas Contoh". State sebelum dan sesudah live check sama; 0 error.
- Gate: **PASS** seluruh blok 18.4; tidak ada FAIL.

## 19. Amendemen 2026-12-16: Logo UNJANI di Result Card

Operator meminta medali bintang di result card diganti logo UNJANI. Markup `.result-medallion` yang berisi SVG bintang diganti dengan logo resmi; tidak ada perubahan pada panggung, data, suara, atau alur undian. Mode antislop tetap **DURING**.

### 19.1 Perubahan

- **HTML `public/index.html`:** `.result-medallion` kini berisi `<img src="/img/logo-unjani.png" alt="" width="512" height="512">`; SVG bintang dihapus. Wadah tetap `aria-hidden="true"` karena logo bersifat dekoratif di modal yang sudah membacakan "SELAMAT!", Unit Kerja, dan hadiah; `alt=""` sesuai.
- **CSS `public/style.css`:**
  - Lingkaran emas, gradien, warna ikon, glow, dan bayangan pada `.result-medallion` dihapus; wadah transparan, `border-radius: 0`, `box-shadow: none`.
  - Ukuran logo `clamp(64px, 7.2vw, 84px)`; gambar memakai `object-fit: contain`, `width/height: 100%`.
  - `mix-blend-mode: multiply` dipasang pada **wadah** `.result-medallion`, bukan pada `img`. Percobaan pertama memasang multiply pada `img` di dalam wadah yang dianimasikan (transform/opacity membentuk stacking context) meninggalkan kotak putih di sekitar crest; setelah multiply dipindah ke wadah, latar putih logo menyatu dengan kartu. Screenshot akhir sudah diperiksa.
- **Animasi `public/variants.css`:** `@keyframes result-medallion-pop` diubah dari rotasi -22° ke 4° lalu 0° menjadi geser dan skala saja (`translateY(10px) scale(.72)` → `translateY(-2px) scale(1.04)` → `translateY(0) scale(1)`). Crest institusi tidak diputar; durasi dan kurva tetap. Reduced motion tetap mematikan animasi.
- **Guard:** `--choreo-version: 13`; `_shared.js` 13.
- **Dokumentasi dan gambar:** README, laporan ini, addendum spec/plan; `modal-hasil-desktop.png` dan `modal-hasil-mobile.png` diperbarui dengan hasil nyata.
- Tidak ada perubahan backend, API, database, state, suara, atau varian.

### 19.2 Verifikasi

- **Desktop 1920 (modal pratinjau dan modal nyata):** tidak ada SVG bintang; `img` menunjuk `/img/logo-unjani.png`, `alt=""`, `complete`, ukuran alami 512×512, tampil 84×84; wadah transparan (`background-color: rgba(0,0,0,0)`, `background-image: none`, `border-radius: 0`, `box-shadow: none`), `mix-blend-mode: multiply`; kartu 760×513, dialog y284-796 di dalam 1920×1080; tanpa overflow; tidak ada kotak putih di sekitar crest.
- **Mobile 390:** logo 64×64; dialog 367×395 di y225-619 pada 390×844; muat; tanpa overflow; tidak ada kotak putih.
- **Tujuh lebar (1440, 1280, 1024, 768, 390, 360, 320):** logo 84 px pada 1440/1280, 74 px pada 1024, 64 px pada 768 ke bawah; semua dialog muat: 1440×900 y198-702; 1280×800 y150-650; 1024×768 y155-613; 768×1024 y309-715; 390×844 y225-619; 360×640 y124-516; 320×568 y88-480; tanpa overflow; tidak ada SVG bintang; gambar selesai dimuat.
- **Alur nyata data uji:** Kartu undian ke-1 menampilkan modal "UNDIAN KE-1 SELESAI" + logo + "Fakultas Kedokteran" + "Mobil 2023"; Kartu undian ke-2 di mobile menampilkan "UNDIAN KE-2 SELESAI" + logo + "Fakultas Kedokteran Gigi" + "Mobil 2026". Tombol "Lanjut"/Escape tetap menutup modal dan mengembalikan fokus.
- **Guard 13:** sentinel 12 disuntikkan; reload otomatis; versi 13, satu panggung, tidak ada SVG bintang, logo ada, 0 animasi.
- **Live setelah deploy (tanpa restart):** halaman normal `runId = 9`, `drawn = 0/9` menampilkan "Undian ke-1 dari 9" + "Fakultas Ilmu Sosial dan Ilmu Politik"; modal pratinjau live menampilkan logo 84×84, tanpa SVG bintang, wadah transparan, `mix-blend-mode: multiply`, gambar termuat, dialog 513 px muat, tanpa overflow; guard 12 memuat ulang otomatis ke versi 13; state sebelum dan sesudah identik; 0 error.
- **Error:** 0 page error dan 0 console error.
- **Test:** 35/35 lulus di tree live; audit 0 vulnerability; 32 file JS lulus `node --check`.

### 19.3 antislop Delivery Gate (lingkup: logo result card)

Laporan **scoped** untuk penggantian ikon di result card; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada copy baru; teks modal tidak berubah.
- **R-03 PASS:** 320-1920 dan 320×568 diuji; logo dan dialog muat; tanpa overflow; tombol tetap 44 px.
- **R-17 PASS:** tidak ada angka atau data baru.
- **R-23 PASS:** memakai aset logo yang sudah ada (`/img/logo-unjani.png`); tidak ada aset baru.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tidak ada teks atau warna teks baru; kontras teks modal yang ada tidak berubah; logo adalah gambar merek.
- **R-26 PASS:** tombol "Lanjut" dan Escape tetap berfungsi; tidak ada kontrol baru.
- **R-27 PASS:** modal pratinjau dan modal nyata menampilkan logo; state draft, running, selesai, dan error tidak berubah.
- **R-32 PASS:** fokus modal dan Escape tidak berubah; gambar dekoratif memakai `alt=""` di dalam `aria-hidden`; tidak ada ARIA yang bertentangan.
- **R-33 PASS:** perubahan langsung di sumber; tidak ada patch script; salinan kerja dibersihkan.
- **R-35 PASS:** dijalankan di preview dan alur nyata, tujuh lebar, mobile, guard; screenshot diperiksa; 0 error.
- **R-36, R-38 PASS:** tidak ada klaim atau data karangan; logo institusi yang benar.
- **R-37 PASS:** arah visual tetap; hanya ikon yang diganti sesuai permintaan.
- **R-39 PASS:** tidak ada gerak baru; pop medali tidak lagi memutar crest; reduced motion tetap mematikan animasi; `img` memiliki `width`/`height` 512 dan rasio terjaga; logo bukan hero.
- **R-40 PASS:** tanpa media atau skrip baru; aset logo lokal yang sudah ada.
- **Purpose-Gate:**
  - **R-04 PASS:** bintang generik diganti crest institusi; relevansi langsung dengan identitas UNJANI dan momen hasil.
  - **R-01, R-12, R-13 PASS:** lingkaran gradien emas, glow, dan bayangan medali dihapus; tidak ada pengganti; kartu hasil tetap satu-satunya elevasi.
  - **R-06 PASS:** tipografi modal tidak berubah.
  - **R-19 PASS:** animasi pop dipertahankan sebagai penanda hasil, tetapi tanpa rotasi merek; durasi 0,78 detik; reduced motion; gerak total tetap di bawah 5 detik.
  - **R-31 PASS:** alasan satu baris: hasil undian adalah momen institusional, jadi crest UNJANI menggantikan bintang dekoratif; logo tampil telanjang seperti di header, tanpa bingkai.
- **Liveliness PASS:** logo menjadi fokus pertama modal sebelum "SELAMAT!", lalu nama Unit Kerja; pesan dan tombol tetap satu fokus; tidak ada elemen pengisi.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 kontrol berfungsi; C-3 tidak ada bagian pengisi; C-4 semua state/lebar/modal diuji; C-5 logo asli. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** logo tajam dan menyatu dengan kartu; tidak ada kotak putih; fokus/Escape tetap; tanpa emoji; mobile tanpa overflow; kode bersih.

**Blok di luar edit:** koreografi 11 varian, suara, panel giliran, `nextUnit`, ringkasan, admin, login, API, database.

### 19.4 Deployment

- Yang berubah: `public/index.html`, `public/style.css`, `public/variants.css`, `public/js/variants/_shared.js`, README, dokumen, `modal-hasil-desktop.png`, `modal-hasil-mobile.png`.
- **Hanya aset statis; server live tidak di-restart.** Saat deployment, operator sudah memulai event baru: `runId = 9`, `drawn = 0/9`, tampilan **Kartu Terpilih**, `nextUnit = 'Fakultas Ilmu Sosial dan Ilmu Politik'`. State tidak disentuh.
- Tab layar depan perlu **muat ulang sekali** untuk memuat logo baru; guard 13 memuat ulang otomatis saat tab lama beralih varian. Sesi admin dan event tetap berjalan.
- Gate: **PASS** seluruh blok 19.3; tidak ada FAIL.
- Database pengembangan tidak disentuh oleh verifikasi ini; semua undian uji dilakukan di `unjani_undian_test`.

## 20. Deploy Produksi 2026-12-16: Server 72, `lucky.unjani.ac.id`

Deploy produksi pertama aplikasi Undian Hadiah UNJANI di server 72 (`103.145.101.72`, alias SSH `server72`, port 2211), domain `https://lucky.unjani.ac.id`. Tidak ada perubahan kode UI pada langkah ini; kode yang di-deploy adalah commit `18cfba2`. Aplikasi lain di server, termasuk `dev.screen.unjani.ac.id`, tidak diubah.

### 20.1 Kondisi awal dan target

- DNS `lucky.unjani.ac.id` sudah A ke `103.145.101.72`.
- Server belum memiliki vhost `lucky.unjani.ac.id`; request HTTPS jatuh ke server default `dev.screen.unjani.ac.id` sehingga sertifikat tidak cocok dan yang tampil adalah UNJANI CMS Display.
- Server: CentOS Stream 10, aaPanel/BT nginx, MariaDB 10.11.16, belum ada Node.js, port 3000 bebas, repo GitHub `mang-wildan/lucky.unjani.ac.id` publik.
- Tujuan: memasang aplikasi di domain yang sama tanpa mengganggu situs atau database lain.

### 20.2 Yang dipasang

- **Node.js v24.24.0** di `/www/server/nodejs/v24.24.0` (symlink `current`, `/usr/local/bin/node`, `npm`, `npx`).
- **Aplikasi:** clone repo ke `/www/wwwroot/lucky.unjani.ac.id`, commit `18cfba2`, branch `master`, owner `www:www`; `npm ci --omit=dev`.
- **Database:** MariaDB `unjani_undian`, user `undian_app` dengan hak hanya pada database itu; `npm run db:setup` menerapkan schema dan seed. Hasil: event `draft`, `run_no = 0`, 11 peserta seed, 9 hadiah, 1 admin.
- **Konfigurasi:** `.env` produksi di direktori aplikasi, mode 600, owner `www`; berisi `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=3000`, `TRUST_PROXY=1`, kredensial DB, `SESSION_SECRET` acak. Tidak masuk repo dan tidak dicatat di dokumen.
- **Admin:** akun `admin` dibuat lewat `npm run admin:create -- admin`; password awal diserahkan terpisah dan tidak ditulis di repo/dokumen.
- **Service:** `/etc/systemd/system/undian-lucky.service`, `User=www`, `WorkingDirectory=/www/wwwroot/lucky.unjani.ac.id`, `ExecStart=/www/server/nodejs/v24.24.0/bin/node server.js`, `Restart=always`, enabled. Satu proses; log ke journald.
- **Nginx:** `/www/server/panel/vhost/nginx/lucky.unjani.ac.id.conf`; HTTP 80 mengalihkan ke HTTPS (kecuali `/.well-known/acme-challenge/`), HTTPS 443 reverse proxy ke `127.0.0.1:3000` dengan `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`. Vhost lain tidak disentuh.
- **TLS:** Let's Encrypt ECC melalui acme.sh (`/opt/acme.sh`, home `/root/.acme.sh`), webroot `/www/wwwroot/lucky.unjani.ac.id`; sertifikat dipasang ke `/www/server/panel/vhost/cert/lucky.unjani.ac.id/{fullchain,privkey}.pem`; reload nginx; cron renew `15 3 * * * /opt/acme.sh/acme.sh --cron --home /root/.acme.sh`.
- **Kebersihan:** script deploy dan file password sementara dihapus dari `/tmp`; `safe.directory` Git ditambahkan untuk root; tidak ada perubahan pada `dev.screen` atau situs lain.

### 20.3 Verifikasi produksi

- **DNS dan TLS:** A `103.145.101.72`; `http://lucky.unjani.ac.id/` → `301 https://lucky.unjani.ac.id/`; HTTPS 200; sertifikat Let's Encrypt (`CN=lucky.unjani.ac.id`, SAN hanya domain itu), berlaku 16 Desember 2026 sampai 16 Maret 2027; HTTP/2 aktif.
- **Header:** CSP Helmet (`default-src 'self'; frame-ancestors 'none'; ...`), HSTS tunggal `max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`. Header HSTS ganda dari nginx dihapus setelah verifikasi.
- **Beranda (1920×1080, Chromium):** `https://lucky.unjani.ac.id/` memuat "Undian Hadiah UNJANI - Kocok Bola", H1 "UNDIAN HADIAH UNJANI", "Undian ke-1 dari 9", nama giliran tersembunyi, tombol "Kocok" nonaktif, tombol suara tersembunyi (varian Bola), logo selesai dimuat 62 px, footer "© Universitas Jenderal Achmad Yani", view `draft`, 0 animasi berjalan, tanpa overflow, 0 error.
- **Admin:** `/admin` tanpa sesi → 302 ke `/admin/login`; login `admin` berhasil; dashboard "Dashboard Admin · Undian Hadiah UNJANI", H1 "UNDIAN HADIAH UNJANI", form mulai tersedia, tidak ada nama lama; 0 error. Tidak ada konfigurasi peserta atau prewinner yang diubah saat verifikasi.
- **Pratinjau Kartu:** `/?preview=kartu` menampilkan "Undian ke-1 dari 9" + "Fakultas Contoh", tombol "Suara aktif", modal dengan logo UNJANI 84×84 (tanpa SVG bintang, `mix-blend-mode: multiply`), "PRATINJAU TAMPILAN", "SELAMAT!", "Fakultas Contoh"; 0 error.
- **Aset:** `/img/logo-unjani.png` 200 `image/png` 256.274 byte; `/style.css` 200 39.899 byte; `/js/sound.js` 200 8.401 byte; `/admin/login` 200.
- **State:** sebelum dan sesudah verifikasi identik: `{"status":"draft","drawn":0,"total":9,"runId":0,"variant":"bola","nextUnit":null}`.
- **Service:** `undian-lucky.service` active dan enabled; mendengarkan `127.0.0.1:3000`; log startup "Undian Hadiah UNJANI berjalan di http://127.0.0.1:3000". Peringatan `MemoryStore` dari `express-session` muncul sesuai desain satu proses; sesi admin hilang saat restart dan admin perlu login ulang.
- **Situs lain:** `https://dev.screen.unjani.ac.id/` tetap menyajikan "UNJANI CMS Display - Dashboard Utama"; tidak ada vhost atau database lain yang diubah.
- **Repo dan test:** kode di server sama dengan commit `18cfba2`; test lokal 35/35, audit 0 vulnerability, 32 file JS lulus `node --check`. Database tes tidak dibuat di produksi.
- **Bukti gambar:** [produksi-beranda.png](screenshots/produksi-beranda.png), [produksi-admin.png](screenshots/produksi-admin.png), [produksi-preview-modal.png](screenshots/produksi-preview-modal.png).

### 20.4 Status awal dan langkah operator

- Aplikasi produksi masih **draft** dan belum memiliki undian. Tampilan default `01 Kocok Bola`.
- Langkah berikutnya di `/admin`: isi Nama untuk 11 peserta, nonaktifkan 2 Unit Kerja, tetapkan 2 penerima Mobil 2023, lalu **Mulai Undian**.
- Ganti password admin awal setelah serah terima: `ADMIN_PASSWORD='...' npm run admin:create -- admin` di `/www/wwwroot/lucky.unjani.ac.id` (atau minta reset).
- Backup database otomatis belum dikonfigurasi oleh deploy ini; siapkan backup MariaDB lewat aaPanel atau `mysqldump` sebelum acara.
- Panduan operasional ada di README bagian **Deploy Produksi (server 72)**.

### 20.5 Gate

Tidak ada perubahan UI, copy, atau aset visual pada langkah deploy ini; antislop Delivery Gate tidak berlaku untuk pekerjaan deployment. Verifikasi difokuskan pada akses domain, TLS, service, database, keamanan sesi admin, integritas situs lain, dan state aplikasi; semua bukti tercatat di 20.3.

## 21. Amendemen 2026-12-16: Akses `lucky.unjani.ac.id` Hanya dari IP UNJANI

Operator meminta situs hanya bisa diakses dari IP UNJANI. Allowlist Nginx diterapkan pada vhost `lucky.unjani.ac.id` dengan pola yang sama seperti `dev.screen.unjani.ac.id` di server 72. Tidak ada perubahan aplikasi, database, atau UI.

### 21.1 Perubahan

- **Vhost `/www/server/panel/vhost/nginx/lucky.unjani.ac.id.conf`:** pada blok HTTP 80 dan HTTPS 443 ditambahkan:

  ```nginx
  allow 127.0.0.1;
  allow ::1;
  allow 10.0.0.0/8;
  allow 172.16.0.0/12;
  allow 192.168.0.0/16;
  allow 103.145.101.0/24;
  deny all;
  ```

  Blok privat RFC1918 diperlukan karena klien di jaringan kampus dapat terlihat dengan IP privat (koneksi SSH operasional terlihat dari `10.40.38.34`); `103.145.101.0/24` adalah blok publik UNJANI (server dan egress langsung kampus `103.145.101.2`).
- **Pengecualian ACME:** `location ^~ /.well-known/acme-challenge/` di blok HTTP memakai `allow all` agar Let's Encrypt tetap dapat memverifikasi perpanjangan sertifikat. Jalur ini hanya menyajikan berkas challenge; aplikasi, API, dan admin tetap tertutup.
- **Cakupan:** seluruh domain, termasuk `/`, `/admin`, `/api/*`, dan preview. Vhost lain, termasuk `dev.screen.unjani.ac.id`, tidak diubah. Tidak ada restart Node; hanya `nginx -s reload`.
- **Bypass proxy di mesin operator:** browser di mesin ini memakai proxy sistem `127.0.0.1:10810` dengan egress `45.58.242.53` (bukan UNJANI), sehingga ikut terkena 403. Entri `lucky.unjani.ac.id` ditambahkan ke `ProxyOverride` Windows agar browser langsung memakai jaringan UNJANI tanpa mengubah allowlist. Egress proxy tidak diizinkan.

### 21.2 Verifikasi

- `nginx -t`: syntax ok; reload berhasil; `systemctl is-active undian-lucky`: active; state tetap `draft`, `runId 0`, `drawn 0/9`.
- **Dari jaringan UNJANI dengan akses langsung:**
  - `curl.exe` (egress `103.145.101.2`): `https://lucky.unjani.ac.id/` 200; `/api/state` 200 `draft`; `/admin/login` 200.
  - Chromium setelah bypass proxy: 200, judul "Undian Hadiah UNJANI - Kocok Bola", H1 "UNDIAN HADIAH UNJANI", "Undian ke-1 dari 9", tanpa overflow, 0 error.
- **Dari luar jaringan UNJANI (node publik check-host.net):** `GET https://lucky.unjani.ac.id/api/state` dari node Brasil, Rusia, dan Amerika Serikat menghasilkan **403 Forbidden** dari `103.145.101.72`. Artinya pengunjung eksternal tidak dapat membuka aplikasi maupun API.
- **Jalur ACME dari luar:** `GET http://lucky.unjani.ac.id/.well-known/acme-challenge/ip-probe.txt` dari node Bulgaria dan Jepang menghasilkan **200 OK**; berkas probe dihapus setelah uji. Perpanjangan sertifikat otomatis tetap dapat berjalan.
- **Situs lain:** `dev.screen.unjani.ac.id` tetap menyajikan UNJANI CMS Display; allowlist hanya di vhost `lucky.unjani.ac.id`.
- **Batasan:** pengunjung dari luar kampus perlu VPN/jaringan UNJANI; jika ada rentang IP UNJANI lain di luar `103.145.101.0/24` atau IP publik tambahan, tambahkan ke blok `allow` lalu reload nginx. Pengelolaan admin dari browser yang memakai proxy/VPN non-UNJANI harus mem-bypass domain ini atau mematikan proxy.

### 21.3 Gate

Tidak ada perubahan UI, copy, atau aset visual; antislop Delivery Gate tidak berlaku. Verifikasi difokuskan pada allowlist, akses eksternal, jalur ACME, layanan, dan state; semua bukti tercatat di 21.2.

## 22. Amendemen 2026-12-17: Roda Undian Lambat (Varian 12) dan Fanfare Hasil untuk Semua Varian

Operator meminta tampilan layar depan baru **Roda Undian Lambat** sehingga total menjadi 12 varian, dengan putaran roda sekitar 35 detik yang makin lambat lalu berhenti. Operator juga meminta efek suara meriah saat kartu hadiah hasil muncul untuk semua varian. Mode antislop tetap **DURING**.

### 22.1 Varian ke-12: Roda Undian Lambat

- **Metadata `public/js/variants/index.js`:** `id: '12'`, `key: 'roda-lambat'`, nama "Roda Undian Lambat", CTA "Putar", `anticipateMs: 35000`, `revealMs: 1400`, `pauseControl: true`, `sound: true`. Deskripsi menjelaskan putaran sekitar 35 detik dan tombol Jeda.
- **Modul `public/js/variants/roda-lambat.js`:** pembungkus tipis yang memanggil panggung Roda dengan `slow: true`. Panggung tetap satu modul (`roda.js`), sehingga koreografi, layout, suara, dan aksesibilitas tidak diduplikasi.
- **Perilaku putaran (`roda.js`):** 14-16 putaran (Roda cepat 7-8), wind-up 620 ms, durasi 35.000 ms, reveal 1.400 ms; rail menampilkan "RODA UNDIAN LAMBAT". Kurva deselerasi yang sama dengan Roda cepat; kecepatan relatif puncak sekitar 0,92 putaran/detik pada ~13% durasi, lalu turun menjadi sekitar 0,40 putaran/detik di 50%, 0,09 di 75%, dan 0,01 di 90% sebelum berhenti di penunjuk. Roda cepat tetap 3,6 detik + 1,4 detik dan tidak menampilkan tombol Jeda.
- **Kontrol Jeda/Lanjutkan:** tombol 44 px `#pauseButton` di panel, hanya tampil saat putaran lambat berlangsung dan tidak dalam reduced motion. Label "Jeda putaran" / "Lanjutkan putaran", `aria-pressed`, `aria-label` dinamis; status berubah menjadi "Putaran dijeda. Tekan Lanjutkan untuk meneruskan." Saat dijeda, kanvas roda, animasi WAAPI panggung (sinar), dan suara dibekukan; saat dilanjutkan, sisa waktu putaran diteruskan dan bunyi tick dilanjutkan. Tombol disembunyikan setelah fase putaran selesai; fokus dipindahkan ke tombol suara bila tombol Jeda sedang fokus.
- **Ikon:** `public/img/variants/roda-lambat.svg`, turunan ikon Roda dengan jam kecil di sudut sebagai penanda putaran lambat; deskripsi SVG menyebut jam dan putaran lambat.
- **Admin:** teks "Pilih satu dari 12 mekanisme undian"; kartu ke-12 tampil dengan nomor 12, ikon, nama, deskripsi, dan tautan pratinjau. `setDisplayVariant` menerima `12`/`roda-lambat`.
- **Guard:** `--choreo-version: 14`; `_shared.js` 14.

### 22.2 Fanfare hasil untuk semua varian

- **Cue baru `fanfare` di `public/js/sound.js`:** fanfare brass tiga akor (IV, V, I) dengan pickup, bass drum sintetis, lonceng, arpeggio kilau, simbal, dan lapisan applaus sintetis. Tanpa file audio; Web Audio lokal.
- **Pemicu:** `showResult()` di `public/js/front.js` memanggil `playCue('fanfare')` tepat setelah `resultDialog.showModal()`, sehingga bunyi serempak dengan munculnya kartu hasil dan konfeti. Berlaku untuk 12 varian dan mode pratinjau, pada setiap undian.
- **Tombol suara di semua varian:** `updateSoundToggle()` tidak lagi mensyaratkan `variant.sound`; tombol "Suara aktif / Suara mati" 44 px tampil di semua varian. `primeSound()` dipanggil tanpa syarat pada klik tombol undian agar AudioContext siap sebelum modal terbuka; tidak ada audio sebelum pengguna menekan tombol.
- **Mute:** preferensi `localStorage` tetap; saat "Suara mati", fanfare tidak berbunyi dan tidak ada AudioContext yang dibuat; saat dinyalakan kembali, fanfare berikutnya berbunyi.
- **Roda/Kartu/Roda Lambat:** cue gerak yang sudah ada tetap berjalan (tik, riffle, kunci, lonceng), lalu fanfare menambah lapisan hasil. Varian lain kini hanya memutar fanfare saat kartu hasil muncul.
- **Kualitas audio (render offline `OfflineAudioContext`, 44,1 kHz):** fanfare puncak **0,492**, RMS **0,065**, terdengar 0,04-2,76 detik (~2,7 detik), **0 sampel clipping**; pembanding cue lama: `lock` 0,101, `reveal` 0,161, `chime` 0,142, `prize` 0,120. Fanfare sekitar 3x puncak cue lain dan jauh lebih panjang, sesuai permintaan "meriah sekali".

### 22.3 Verifikasi browser (salinan kerja, data uji)

- **Roda Undian Lambat (1920, putaran penuh):**
  - Idle: judul "Undian Hadiah UNJANI - Roda Undian Lambat", rail "RODA UNDIAN LAMBAT", "Undian ke-1 dari 9" + "Fakultas Contoh", suara aktif, tombol Jeda tersembunyi, 0 audio, tanpa overflow.
  - Saat berputar: tombol Jeda tampil 44 px, status "Roda berputar lambat dan makin melambat…", panel 541×525, tanpa overflow, audio tick terjadwal (134 oscillator dan 30 buffer pada 1,3 detik).
  - Jeda pada 2,3 detik: label "Lanjutkan putaran", `aria-pressed=true`, status "Putaran dijeda...", kanvas identik selama 2,2 detik (hash sama), animasi panggung berhenti (`roda-screen-rays` paused; pointer/hub sudah selesai), jumlah audio tetap 134/30, tidak ada bunyi baru.
  - Lanjutkan: label "Jeda putaran", `aria-pressed=false`, status kembali sibuk, kanvas bergerak lagi, audio bertambah (248/54).
  - Durasi: putaran **35.165 ms** (diukur dari klik sampai tombol Jeda tersembunyi, dikurangi 3.414 ms jeda), reveal + buka modal 1.846 ms; total klik ke modal **40.425 ms** termasuk jeda 3.414 ms (tanpa jeda sekitar 37 detik: 35,2 detik putar + 1,4 detik reveal + overhead).
  - Modal: "SELAMAT!", logo UNJANI, kartu hasil; audio bertambah menjadi 324/69 (kunci + lonceng reveal + fanfare); 0 error.
- **Reduced motion Roda Lambat:** putaran panjang dilewati; modal muncul **282 ms** setelah klik; tombol Jeda tersembunyi; fanfare tetap berbunyi (72 oscillator, 10 buffer); 0 error.
- **Fanfare 12 varian (preview, reduced motion):**
  - Semua 12 varian menampilkan tombol "Suara aktif", tombol Jeda tersembunyi, audio 0 saat idle.
  - Semua 12 varian memutar fanfare saat modal "SELAMAT!" muncul: 66 oscillator + 10 buffer untuk 9 varian; 72 + 10 untuk Kartu, Roda, dan Roda Lambat (cue gerak masing-masing + fanfare). Semua 0 error.
  - Bola (non-reduced): audio 0 selama antisipasi, AudioContext sudah dibuat saat klik (contexts 1, oscillator 0); saat modal muncul audio 66/10; tombol suara tampil; modal ~4,1 detik setelah klik.
  - Roda cepat: audio 36/36 saat berputar, tombol Jeda tidak tampil, modal ~6,1 detik, audio 112/51; perilaku cepat tidak berubah.
- **Mute pada Bola:** sebelum putar, klik suara → "Suara mati", `aria-pressed=false`, `localStorage=off`; saat modal muncul audio tetap 0/0/0; dinyalakan kembali → "Suara aktif", `localStorage=on`.
- **Mobile 390 dan 320 (Roda Lambat dijeda):** tombol Jeda/Lanjutkan tampil 44 px; panel 358×399 (390) dan 288×399 (320); tanpa overflow horizontal; `scrollHeight` 1074/1063; status jeda terbaca.
- **Admin:** 12 kartu varian; kartu ke-12 "Roda Undian Lambat" bernomor 12, ikon `/img/variants/roda-lambat.svg` termuat 68 px; subjudul "Pilih satu dari 12 mekanisme undian"; memilih `roda-lambat` lewat form mengubah `/api/state` ke `variant: 'roda-lambat'`.
- **Guard 14:** sentinel 13 disuntikkan; reload otomatis; versi 14; satu panggung; tombol suara tampil; tombol Jeda tersembunyi.
- **Error:** 0 page error dan 0 console error pada seluruh skenario.
- **Test:** 35/35 lulus (termasuk 12 opsi admin, 12 ikon/aset, penerimaan `roda-lambat`, audit `/12 Roda Undian Lambat/`); audit 0 vulnerability; 32 file JS lulus `node --check`.
- **Bukti gambar:** [12-varian.png](screenshots/12-varian.png), [roda-lambat.png](screenshots/roda-lambat.png), [roda-lambat-modal.png](screenshots/roda-lambat-modal.png), [admin-12-varian.png](screenshots/admin-12-varian.png), [ikon-varian-12.png](screenshots/ikon-varian-12.png).

### 22.4 antislop Delivery Gate (lingkup: Roda Undian Lambat dan fanfare)

Laporan **scoped** untuk varian baru, kontrol jeda, dan suara hasil; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada em dash di copy baru; label "Roda Undian Lambat", "Jeda putaran", "Lanjutkan putaran", "Suara mati" jelas.
- **R-03 PASS:** 320-390 dan 1920 diuji; tombol Jeda 44 px; panel dan panggung muat; tanpa overflow; panggung Roda memakai ruang aman yang sama.
- **R-17 PASS:** nama varian dan nomor 12 nyata; audit dan test memakai data nyata; tidak ada angka karangan.
- **R-23 PASS:** ikon `roda-lambat.svg` adalah varian dari ikon Roda yang sudah ada (jam kecil), dibuat karena varian baru membutuhkan ikon di admin; tidak ada aset eksternal.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tidak ada teks atau warna teks utama baru; label tombol Jeda memakai teks gelap di permukaan terang; fokus emas; kontras modal/panel tetap.
- **R-26 PASS:** tombol Jeda/Lanjutkan benar-benar membekukan dan meneruskan putaran; tombol suara mematikan fanfare; tombol Putar/modal tetap berfungsi.
- **R-27 PASS:** state idle, berputar, dijeda, hasil, pratinjau, draft, selesai, dan error tertangani; tombol Jeda hanya tampil saat relevan; `nextUnit` dan panel giliran tidak berubah.
- **R-32 PASS:** tombol Jeda native, `aria-pressed`, label dinamis, fokus terlihat, 44 px; fokus dipindahkan ke tombol suara saat tombol Jeda disembunyikan; keyboard Tab/Enter diuji pada alur; modal/Escape tetap.
- **R-33 PASS:** perubahan di sumber; test diperbarui; tidak ada patch script; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test; preview 12 varian; putaran penuh 35 detik; jeda/lanjut; 12 fanfare; mute; mobile; admin; guard; 0 error.
- **R-36, R-38 PASS:** klaim audio didukung render offline (puncak 0,492, RMS 0,065, tanpa clipping, 2,7 detik) dan pengukuran durasi; tidak ada klaim tanpa bukti.
- **R-37 PASS:** arah visual Roda dipertahankan; varian baru memakai panggung yang sama; fanfare hanya audio, tidak menambah dekorasi.
- **R-39 PASS:** gerak 35 detik memiliki tombol **Jeda/Lanjutkan**; reduced motion melewati putaran panjang; suara tidak autoplay (AudioContext baru setelah klik); tombol suara 44 px tersedia di semua varian; mute menghormati preferensi; tidak ada loop; teks status `aria-live`.
- **R-40 PASS:** tanpa media atau skrip pihak ketiga; audio disintesis; ikon SVG lokal; tidak ada aset eksternal; tidak ada klaim performa yang tidak diukur.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: Roda Lambat memberi kesempatan seremoni lebih panjang dengan ketegangan yang menurun bertahap, sementara Jeda menjaga kendali operator dan aksesibilitas; fanfare menandai momen hasil untuk semua varian tanpa bergantung pada varian mana yang dipilih.
  - **R-19 PASS:** gerak panjang hanya di Roda Lambat, dipilih operator, dengan jeda dan reduced motion; Roda cepat tetap di bawah 5 detik.
  - **R-04 PASS:** ikon jam pada Roda Lambat relevan dengan makna "lambat"; ikon Roda lain tidak berubah.
  - **R-01/R-12/R-13 PASS:** tidak ada gradien, bayangan, atau glow baru; tombol Jeda memakai border tipis fungsional.
  - **R-06 PASS:** Sora/DM Sans/IBM Plex Mono tetap. **R-08 PASS:** panah tidak berubah.
- **Liveliness PASS:** Roda Lambat tetap satu titik fokus; rail "RODA UNDIAN LAMBAT" dan jam pada ikon menandai identitas; tombol Jeda sederhana dan tidak bersaing dengan tombol Putar; fanfare memperkuat momen hasil.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 semua kontrol berfungsi (Jeda, Lanjutkan, Suara, Putar, modal); C-3 tidak ada bagian pengisi; C-4 semua state/lebar/reduced/mute diuji; C-5 pengukuran nyata. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tombol 44 px, fokus terlihat, status live; tanpa emoji; copy Indonesia; mobile tanpa overflow; kode memakai modul Roda yang sama; tidak ada duplikasi berlebihan.

**Blok di luar edit:** alur spin/backend, panel giliran, `nextUnit`, logo hasil, allowlist IP, ringkasan, admin selain teks jumlah varian, login, database.

### 22.5 Deployment

- Perubahan: `public/js/variants/index.js`, `public/js/variants/roda.js`, `public/js/variants/roda-lambat.js` (baru), `public/img/variants/roda-lambat.svg` (baru), `public/js/sound.js`, `public/js/front.js`, `public/index.html`, `public/style.css`, `public/variants.css`, `public/js/variants/_shared.js`, `views/admin.ejs`, `tests/integration.test.js`, README, dokumen, dan gambar.
- **Deploy ke server 72:** commit kode `2e1afec` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`; `npm ci --omit=dev` (85 paket); `systemctl restart undian-lucky`; service active. Aset baru tersaji: `/js/variants/roda-lambat.js` 200, `/img/variants/roda-lambat.svg` 200, `/js/sound.js` 200.
- **State produksi sebelum dan sesudah restart sama:** `status = draft`, `drawn = 0/9`, `runId = 4`, `variant = 'kartu'`, `nextUnit = null`. Tidak ada data yang berubah. Sesi admin di memori berakhir karena restart; login admin berhasil kembali.
- **Verifikasi produksi (Chromium, 1920):**
  - Admin menampilkan **12 kartu varian**; kartu ke-12 "Roda Undian Lambat" bernomor 12, ikon `/img/variants/roda-lambat.svg` termuat; subjudul "Pilih satu dari 12 mekanisme undian"; pilihan aktif tetap "04 · Kartu Terpilih" (tidak ada konfigurasi yang diubah).
  - Pratinjau `/?preview=roda-lambat`: judul "Undian Hadiah UNJANI - Roda Undian Lambat", rail "RODA UNDIAN LAMBAT", "Undian ke-1 dari 9" + "Fakultas Contoh", "Suara aktif", tombol Jeda tersembunyi saat idle, audio 0.
  - Saat berputar: tombol "Jeda putaran" 44 px; audio 134 oscillator + 30 buffer; status "Roda berputar lambat dan makin melambat…".
  - Jeda: label "Lanjutkan putaran", `aria-pressed=true`, status jeda, kanvas identik selama 1,5 detik, audio tetap 134/30. Lanjutkan: label "Jeda putaran", audio naik ke 251/55, kanvas bergerak lagi.
  - Putaran selesai sekitar 35,9 detik (pengukuran kasar termasuk waktu tunggu uji), reveal + modal 1,9 detik; modal "SELAMAT!" + logo UNJANI + "Fakultas Contoh"; audio 329/70 (kunci, lonceng reveal, fanfare); tombol Jeda tersembunyi; tanpa overflow; 0 error.
  - Pratinjau Bola: tombol "Suara aktif" tampil di varian yang sebelumnya bisu; audio 0 selama antisipasi (AudioContext sudah dibuat saat klik); fanfare 68 oscillator + 10 buffer saat modal "SELAMAT!" muncul; tanpa overflow; 0 error.
- **Allowlist IP dan situs lain tidak berubah:** vhost `lucky.unjani.ac.id` tetap sama; `dev.screen.unjani.ac.id` tidak disentuh; database, `.env`, sertifikat, dan cron ACME tidak diubah.
- **Bukti gambar produksi:** [produksi-roda-lambat-modal.png](screenshots/produksi-roda-lambat-modal.png), [produksi-admin-12-varian.png](screenshots/produksi-admin-12-varian.png).
- Operator perlu **memuat ulang tab layar depan** untuk memuat 12 varian dan tombol suara baru; guard 14 memuat ulang otomatis saat tab lama beralih varian. Pilihan "Roda Undian Lambat" dapat diaktifkan dari admin kapan saja lewat Simpan Tampilan; memilih varian tidak mereset acara.

## 23. Amendemen 2026-12-17: Kartu Terpilih 10 Detik dengan Lima Lintasan Kocok dan Jeda Animasi

Operator meminta Kartu Terpilih ditambah animasi lagi dan diperlambat saat mengocok agar totalnya menjadi 10 detik. Varian tetap 12 (Kartu Terpilih yang diubah, bukan varian baru). Mode antislop tetap **DURING**.

### 23.1 Perubahan koreografi

- **Metadata `public/js/variants/index.js`:** Kartu Terpilih `anticipateMs: 8700`, `revealMs: 1300`, `pauseControl: true`; total terkonfigurasi **10.000 ms**. Deskripsi dan `busyText` menyebut lima lintasan dan tombol Jeda animasi.
- **Lima lintasan kocok:** dari 3 lintasan (6 persilangan) menjadi **5 lintasan (10 persilangan)**; setiap persilangan kini punya keyframe busur angkat (11 px) di antara posisi paket kiri dan kanan, sehingga kartu melengkung naik-turun saat menyilang.
- **Tempo diperlambat:** seluruh fase memakai timeline 8,7 detik: wind-up 0,055; melebar 0,23; ayunan/hover baru di 0,275 dan 0,31; kumpul 0,37; kocok 0,40-0,76 (10 persilangan, busur di 0,385-0,74); kumpul akhir 0,82; sebar 0,86-0,92; pilih 0,955-1,0. Fase kocok kini sekitar 3,1 detik (sebelumnya sekitar 1 detik) dengan interval persilangan sekitar 0,35 detik (sebelumnya sekitar 0,14 detik).
- **Keyframe:** setiap kartu belakang memakai 30 keyframe, kartu utama 31 keyframe, durasi animasi 8.700 ms. Ayunan dan busur adalah gerakan tambahan; tidak ada aset baru.
- **Suara:** 10 tik riffle pada 0,40-0,76 (sebelumnya 6), whoosh saat mulai mengocok di 0,37; sebar 0,86; pilih 0,93. Cue reveal (flip, chime, prize) tetap; fanfare hasil tetap.
- **Jeda animasi:** `pause()`/`resume()` di Kartu membekukan seluruh animasi WAAPI kartu, aura, cincin, kilau, percikan, dan sinar; `stopCues()` menghentikan bunyi yang terjadwal; `scheduleKartuCues(total, elapsed)` menjadwalkan sisa cue saat dilanjutkan; `runToken` mencegah pose akhir diterapkan bila stage di-reset saat animasi berjalan. Label tombol menjadi generik **"Jeda animasi / Lanjutkan animasi"** untuk Roda Lambat dan Kartu; status "Animasi dijeda. Tekan Lanjutkan untuk meneruskan."
- **Front, HTML, CSS:** tombol Jeda sudah ada; label disesuaikan; guard **15** (`variants.css`, `_shared.js`). Roda Lambat kini memakai label "Jeda animasi / Lanjutkan animasi" yang sama.
- **Dokumentasi:** README (tabel varian, koreografi, suara, desain, tangkapan layar), laporan ini, addendum spec/plan, dan gambar `kartu-10-detik.png`, `kartu-10-mobile-paused.png`, `kartu-10-modal.png`.

### 23.2 Verifikasi browser (salinan kerja, data uji)

- **Durasi bersih (tanpa jeda, 1920):** animasi 8.700 ms; terukur klik ke akhir antisipasi **9.067 ms** (termasuk overhead polling), reveal + modal **1.371 ms**, total klik ke modal **10.438 ms**. Terkonfigurasi 8,7 + 1,3 = **10,0 detik**.
- **Keyframe terverifikasi saat berputar:** kartu belakang 30 keyframe, kartu utama 31 keyframe; offset 0; 0,055; 0,23; 0,275; 0,31; 0,37; 0,385; 0,40; 0,42; 0,44; ...; 0,76; 0,82; 0,86; 0,92; 1.
- **Status saat mengocok:** "Kartu melebar, dikocok lima lintasan, lalu berterbangan…"; tombol "Jeda animasi" 44 px; audio 19 oscillator + 28 buffer pada 1,7 detik.
- **Jeda pada 2,3 detik:** label "Lanjutkan animasi", `aria-pressed=true`, status "Animasi dijeda..."; seluruh animasi kartu/aura/cincin/kilau/percikan/sinar berstatus `paused`; posisi 9 kartu identik selama 1,6 detik (snapshot sama); audio tetap 19/28 tanpa bunyi baru; layar dijeda terekam di `kartu-10-detik.png`.
- **Lanjutkan:** label "Jeda animasi", `aria-pressed=false`, status kembali sibuk; kartu bergerak lagi (snapshot berubah); audio naik ke 37/55; total klik ke modal 13,591 ms termasuk jeda 2,851 ms; durasi putar terukur 9,246 ms (termasuk overhead pengukuran), reveal 1,494 ms.
- **Setelah antisipasi:** tombol Jeda tersembunyi; status "Kartu pilihan kembali dan terbuka…"; modal "SELAMAT!" + logo UNJANI + "Fakultas Contoh"; audio 118 oscillator + 67 buffer (riffle, reveal, fanfare); 0 error.
- **Reduced motion:** koreografi panjang dilewati; modal muncul **1.278 ms** setelah klik; tombol Jeda tersembunyi; fanfare tetap berbunyi (74 oscillator, 10 buffer).
- **Mobile 390 (dijeda):** tombol "Lanjutkan animasi" lebar 316 px, tinggi 44 px; panel 358×399; tanpa overflow horizontal; `scrollHeight = 1074`; kartu membentuk kisi 3×3; screenshot `kartu-10-mobile-paused.png`.
- **Guard 15:** sentinel 14 disuntikkan; reload otomatis; versi 15; satu panggung; 0 animasi setelah reload.
- **Error:** 0 page error dan 0 console error.
- **Test:** 35/35 lulus; audit 0 vulnerability; seluruh file JS lulus `node --check`.

### 23.3 antislop Delivery Gate (lingkup: Kartu Terpilih 10 detik dan Jeda animasi)

Laporan **scoped** untuk perubahan Kartu, kontrol jeda, dan labelnya; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada em dash di copy baru; "Jeda animasi", "Lanjutkan animasi", "lima lintasan" jelas.
- **R-03 PASS:** 390 dan 1920 diuji; kartu tetap dalam ruang aman (busur/3×3); tombol Jeda 44 px; panel dan panggung muat; tanpa overflow.
- **R-17 PASS:** tidak ada data atau angka karangan; durasi dan keyframe diukur dari animasi nyata.
- **R-23 PASS:** tidak ada aset baru; hanya keyframe dan kontrol yang ditambah.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tidak ada warna teks baru; tombol Jeda memakai border tipis dan teks gelap di permukaan terang; fokus emas.
- **R-26 PASS:** Jeda/Lanjutkan benar-benar membekukan dan meneruskan animasi serta suara; tombol Tarik Kartu, suara, dan modal tetap berfungsi.
- **R-27 PASS:** state idle, berputar, dijeda, hasil, pratinjau, draft, selesai, error; tombol Jeda hanya tampil selama fase kocok; varian lain tidak berubah.
- **R-32 PASS:** tombol native, `aria-pressed`, label dinamis, 44 px, fokus terlihat; fokus pindah ke tombol suara saat Jeda disembunyikan; keyboard Tab/Enter; modal/Escape tetap.
- **R-33 PASS:** perubahan di sumber; tidak ada patch script; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test, preview Kartu penuh, jeda/lanjut, reduced motion, mobile, guard 15; 0 error.
- **R-36, R-38 PASS:** durasi, keyframe, dan status audio diukur; tidak ada klaim tanpa bukti.
- **R-37 PASS:** arah visual Kartu dipertahankan; hanya tempo, jumlah lintasan, dan ayunan yang ditambah.
- **R-39 PASS:** total 10 detik memiliki tombol **Jeda/Lanjutkan animasi**; reduced motion melewati koreografi panjang; tidak ada autoplay; tombol suara tetap; tidak ada loop.
- **R-40 PASS:** tanpa media/skrip baru; animasi tetap WAAPI + suara sintetis lokal.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: mengocok kartu adalah momen ketegangan utama, jadi lima lintasan dengan busur dan tempo lebih lambat memberi seremoni yang lebih panjang, sementara Jeda menjaga kendali operator untuk gerak di atas 5 detik.
  - **R-19 PASS:** gerak 10 detik kini punya Jeda; Roda Lambat 35 detik juga; Roda cepat dan varian lain tetap di bawah 5 detik.
  - **R-12/R-13 PASS:** tidak ada bayangan, glow, atau gradien baru.
  - **R-06 PASS:** tipografi tetap. **R-08 PASS:** panah tidak berubah.
- **Liveliness PASS:** kartu tetap fokus; busur dan ayunan membuat kocok lebih hidup tanpa menambah elemen pengisi; satu tombol Jeda yang jelas.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 Jeda/Lanjutkan, suara, Tarik Kartu, modal berfungsi; C-3 tidak ada bagian pengisi; C-4 state/lebar/reduced/mute diuji; C-5 durasi dan keyframe nyata. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tombol 44 px, fokus terlihat, status live; tanpa emoji; copy Indonesia; mobile tanpa overflow; token mencegah pose basi; tidak ada duplikasi modul.

**Blok di luar edit:** Roda Lambat (kecuali label Jeda yang disamakan), 10 varian lain, panel giliran, `nextUnit`, logo hasil, allowlist IP, ringkasan, API, database.

### 23.4 Deployment

- **Deploy ke server 72:** commit kode `394fce5` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`; `npm ci --omit=dev` (85 paket); `systemctl restart undian-lucky`; service active. Aset: `/js/variants/kartu.js` 200 (33.244 byte), `/js/variants/index.js` 200, `/js/sound.js` 200.
- **State produksi sebelum dan sesudah restart sama:** `status = draft`, `drawn = 0/9`, `runId = 4`, `variant = 'roda-lambat'` (operator sudah memilih Roda Undian Lambat), `nextUnit = null`. Tidak ada data yang berubah. Sesi admin di memori berakhir; login admin berhasil kembali.
- **Verifikasi produksi (`/?preview=kartu`, Chromium 1920):**
  - Saat mengocok: status "Kartu melebar, dikocok lima lintasan, lalu berterbangan…"; tombol "Jeda animasi" 44 px; kartu belakang 30 keyframe, kartu utama 31 keyframe, durasi animasi 8.700 ms; audio 19 oscillator + 28 buffer.
  - Jeda pada 2,18 detik: label "Lanjutkan animasi", `aria-pressed=true`, status "Animasi dijeda..."; **35 animasi** kartu/aura/cincin/kilau/percikan/sinar berstatus `paused`; posisi seluruh kartu identik selama 1,5 detik; audio tetap 19/28; 0 error.
  - Lanjutkan: kartu bergerak lagi (pose berubah), audio naik ke 37/55; putaran selesai dalam 9,09 detik (termasuk overhead pengukuran), reveal 1,39 detik; total klik ke modal 13,17 detik termasuk jeda 2,69 detik. Tanpa jeda, pengukuran lokal 10,44 detik.
  - Modal "SELAMAT!" + logo UNJANI + "Fakultas Contoh"; audio 118 oscillator + 67 buffer (10 riffle, reveal, fanfare); tombol Jeda tersembunyi; tanpa overflow; 0 error.
  - Admin: 12 kartu; deskripsi Kartu Terpilih sudah menyebut lima lintasan, busur lambat, total sekitar 10 detik, dan tombol Jeda animasi; pilihan aktif tetap **"12 · Roda Undian Lambat"** (tidak ada konfigurasi yang diubah).
- **Allowlist IP, TLS, database, `.env`, dan situs lain tidak berubah;** `dev.screen.unjani.ac.id` tetap menyajikan UNJANI CMS Display.
- **Bukti gambar produksi:** [produksi-kartu-10-paused.png](screenshots/produksi-kartu-10-paused.png), [produksi-kartu-10-modal.png](screenshots/produksi-kartu-10-modal.png), [produksi-admin-12-varian.png](screenshots/produksi-admin-12-varian.png).
- Operator perlu **memuat ulang tab layar depan** agar modul Kartu baru dan guard 15 termuat; guard 15 memuat ulang otomatis saat tab lama beralih varian. Karena tampilan aktif saat ini Roda Undian Lambat, Kartu 10 detik akan langsung dipakai setelah operator memilih **Kartu Terpilih** di admin lalu **Simpan Tampilan**.

## 24. Amendemen 2026-12-17: Rebrand Undian Kendaraan Dinas UNJANI, HADIAH 0X di Kartu Hasil, dan Logo UNJANI di Pusat Roda

Operator meminta tiga perubahan: (1) "UNDIAN HADIAH UNJANI" menjadi **"UNDIAN KENDARAAN DINAS UNJANI"** dan "SEREMONI UNDIAN HADIAH" menjadi **"SEREMONI UNDIAN"** (kata "Hadiah" dihapus); (2) saat kartu hadiah muncul ada tulisan seperti **HADIAH 01**, mengikuti segmen yang ditunjuk jarum roda; (3) bintang di tengah roda diganti **logo UNJANI**. Mode antislop tetap **DURING**.

### 24.1 Perubahan

- **Identitas:** judul halaman, boot eyebrow, H1 header, eyebrow "SEREMONI UNDIAN", judul tab, judul login/admin, H1 admin/login, log server, deskripsi paket, serta teks merek di dalam varian diperbarui: footer Kartu `UNDIAN KENDARAAN DINAS UNJANI`; kanvas Marmer; Nota (merek + footnote "Seremoni Undian"); cincin Tipografi (2 pengulangan baru, muat di lintasan); plakat Domino; stage title Roda. Test front memeriksa merek baru, "Seremoni Undian", tidak ada "Undian Hadiah", dan keberadaan `#resultHadiah`.
- **HADIAH 0X di modal:** elemen `<p class="result-hadiah" id="resultHadiah">` ditambahkan sebelum nama hadiah dan masuk `aria-describedby` ("resultFaculty resultHadiah resultPrize"). `showResult()` mengisi badge dari `stage.resultLabel()` bila ada; jika tidak, dari nomor undian: `HADIAH ${String(payload.drawn || 1).padStart(2, '0')}`. Gaya: pil hijau tua `#0B3A23` dengan teks krem-emas `#FDE68A`, font mono, huruf kapital, kontras sekitar **10,3:1**.
- **Roda dan Roda Lambat:** saat antisipasi, `chosen = randomInt(segmentCount)` disimpan sebagai `resultHadiahLabel = "HADIAH 0X"` (nomor segmen yang sama dengan label `HADIAH 0X` yang digambar di roda). Stage mengekspos `resultLabel()`, dan plakat menampilkan `Hasil Undian · HADIAH 0X` yang sama. `reset()` membersihkan label; fallback reduced motion memakai nomor undian.
- **Varian selain Roda:** badge mengikuti nomor undian. Undian ke-1 = HADIAH 01, ke-2 = HADIAH 02, dan seterusnya; pratinjau memakai HADIAH 01. Ini menjaga badge tetap terisi di semua 12 varian meski tidak ada jarum.
- **Pusat Roda:** isi `.roda-hub` diganti dari SVG bintang menjadi `<img class="roda-hub-logo" src="/img/logo-unjani.png">`; medali hub kini putih (`#fffdf8`) dengan bingkai emas dan ring hijau, logo 88% dari medali (116 px pada 1920, 48 px pada 390). Bintang pada penunjuk tetap; hanya bintang di pusat roda yang diganti. `hubSvg = 0`, logo termuat (`naturalWidth 512`).
- **Guard:** `--choreo-version: 16`; `_shared.js` 16. Tidak ada aset baru; logo yang sudah ada dipakai ulang.
- **Dokumentasi dan gambar:** README, laporan ini, addendum spec/plan; gambar baru `12-varian.png`, `halaman-utama-desktop.png`, `halaman-utama-mobile.png`, `roda-undian.png`, `roda-lambat.png`, `roda-lambat-modal.png`, `modal-hasil-desktop.png`, `kartu-10-detik.png`, `kartu-10-mobile-paused.png`, `kartu-10-modal.png`, `admin-12-varian.png`, `login-kendaraan-dinas.png`, `admin-kendaraan-dinas.png`.

### 24.2 Verifikasi browser (salinan kerja, data uji)

- **Dua belas varian (1920, reduced motion):** semua judul `Undian Kendaraan Dinas UNJANI - <nama varian>`, eyebrow `SEREMONI UNDIAN`, H1 `UNDIAN KENDARAAN DINAS UNJANI`; tidak ada teks "Undian Hadiah" atau "Seremoni Undian Hadiah" di body; tidak ada overflow horizontal. Roda dan Roda Lambat: logo hub `/img/logo-unjani.png` termuat 512 px, tampil 116 px, 0 SVG bintang di hub.
- **Teks merek di varian:** footer Kartu `UNDIAN KENDARAAN DINAS UNJANI` muat tanpa overflow (166 px dari 318 px di 1280; 144 px dari 227 px di 390); Marmer, Nota (merek + footnote "SEREMONI UNDIAN"), cincin Tipografi, dan plakat Domino tampil benar di tangkapan layar.
- **Roda cepat (pratinjau 1920):** modal menampilkan **HADIAH 06**; plakat `Hasil Undian · HADIAH 06`; setelah modal ditutup, segmen di bawah jarum (puncak roda) adalah **HADIAH 06**, sama dengan badge. `aria-describedby = "resultFaculty resultHadiah resultPrize"`.
- **Roda Lambat nyata (putaran 35 detik, data uji):** modal menampilkan **HADIAH 04**, plakat `Hasil Undian · HADIAH 04`, hadiah Mobil 2023, "Undian ke-1 selesai". Setelah modal ditutup, roda tersisa 8 segmen dan segmen di puncak yang ditunjuk jarum tetap **HADIAH 04**; badge dan jarum sama.
- **Kartu (reduced motion, pratinjau):** badge **HADIAH 01** (nomor undian), di samping "Mobil Contoh"; modal 1280 tanpa overflow.
- **Mobile:** 390: H1 dua baris 290×45 px, hub 58 px, logo 48 px, tanpa overflow; modal Kartu 390: dialog 396 px, tombol terlihat; 320×568: H1 220×38 px, hub 58 px, logo 48 px, tanpa overflow; modal 428 px, tombol bawah 473 px (terlihat); badge HADIAH 01 tampil. Plakat Roda 390: 348-486 px di dalam panggung 144-494 px; kicker 163 px tanpa overflow.
- **Roda 1280:** plakat 653-838 px di dalam panggung 143-849 px; kicker `Hasil Undian · HADIAH 08` 163 px tanpa overflow; badge modal HADIAH 08.
- **Login dan admin:** judul "Masuk Admin · Undian Kendaraan Dinas UNJANI" dan "Dashboard Admin · Undian Kendaraan Dinas UNJANI"; eyebrow login "SEREMONI UNDIAN"; H1 "UNDIAN KENDARAAN DINAS UNJANI"; tanpa teks lama; tanpa overflow; tangkapan layar `login-kendaraan-dinas.png` dan `admin-kendaraan-dinas.png`.
- **Guard 16:** sentinel 15 disuntikkan; reload otomatis; versi 16; satu panggung; 0 error.
- **Error:** 0 page error dan 0 console error pada seluruh skenario.
- **Test:** 35/35 lulus (termasuk asersi merek baru, larangan merek lama, dan `#resultHadiah`); audit 0 vulnerability; seluruh file JS lulus `node --check`.

### 24.3 antislop Delivery Gate (lingkup: identitas, HADIAH 0X, logo hub)

Laporan **scoped** untuk perubahan merek, badge HADIAH, dan logo di pusat roda; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada em dash di copy baru; copy Indonesia: "Undian Kendaraan Dinas UNJANI", "Seremoni Undian", "HADIAH 04".
- **R-03 PASS:** 320, 390, 1280, 1920 diuji; H1 mobile dua baris tanpa overflow; badge, plakat, modal, dan hub muat.
- **R-17 PASS:** merek mengikuti nama kegiatan nyata; HADIAH 0X di Roda diambil dari segmen yang benar-benar ditunjuk jarum, bukan angka karangan.
- **R-23 PASS:** tidak ada aset baru; logo resmi UNJANI yang sudah ada dipakai ulang di hub.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** badge HADIAH `#FDE68A` di atas `#0B3A23` kontras sekitar 10,3:1; logo pada medali putih; teks header tetap gelap di latar terang.
- **R-26 PASS:** kontrol, spin, pause, suara, modal tetap berfungsi; label hanya ditambah.
- **R-27 PASS:** idle, berputar, dijeda, hasil, pratinjau, reduced motion, selesai, error; badge diisi di semua state hasil.
- **R-32 PASS:** badge masuk `aria-describedby`; urutan baca fakultas, HADIAH, hadiah; tombol dan fokus modal tidak berubah.
- **R-33 PASS:** perubahan di sumber; test dan addendum diperbarui; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test, 12 varian, Roda nyata dan pratinjau, Kartu, mobile, login/admin, guard 16; 0 error.
- **R-36, R-38 PASS:** durasi dan label diverifikasi dengan pengukuran/DOM serta tangkapan layar; klaim kontras dihitung.
- **R-37 PASS:** arah visual tetap putih-hijau-emas; logo resmi menjadi pusat roda; badge memakai hijau-emas yang sama dengan segmen roda.
- **R-39 PASS:** tidak ada gerak baru; Jeda animasi Roda Lambat/Kartu dan reduced motion tidak berubah.
- **R-40 PASS:** tanpa aset atau skrip eksternal; logo lokal; tidak ada media baru.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: nama "kendaraan dinas" menjelaskan objek undian yang sebenarnya, HADIAH 0X menghubungkan hasil dengan segmen yang ditunjuk jarum, dan logo UNJANI di pusat roda memperkuat identitas institusi pada titik fokus.
  - **R-19 PASS:** tidak ada gerak tambahan; gerak panjang tetap punya Jeda.
  - **R-04 PASS:** logo resmi UNJANI adalah identitas institusi di titik fokus; bintang penunjuk tetap sebagai ornamen fungsional.
  - **R-12/R-13 PASS:** tidak ada bayangan, glow, atau gradien baru; hub justru memakai latar solid; badge solid.
  - **R-06 PASS:** tipografi tetap; penggantian teks di dalam varian muat. **R-08 PASS:** panah tidak berubah.
- **Liveliness PASS:** pusat roda menjadi medali logo yang tenang; halaman tidak mendapat dekorasi pengisi; badge HADIAH menjadi penanda hasil yang jelas.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 semua kontrol tetap berfungsi; C-3 tidak ada bagian pengisi; C-4 12 varian, Roda nyata/pratinjau, Kartu, mobile, reduced, login/admin, guard diuji; C-5 bukti nyata. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.

**Blok di luar edit:** logika spin/backend, panel giliran, `nextUnit`, fanfare, durasi 35 detik/10 detik, pause, allowlist IP, ringkasan, database.

### 24.4 Deployment

- **Konteks acara:** saat deploy, acara produksi sedang **berjalan** (`runId 7`, `drawn 2/9`, tampilan `roda-lambat`, giliran berikutnya Fakultas Teknik); undian terakhir tercatat 14:14 WIB dan deploy dilakukan sekitar 14:22 WIB setelah tidak ada aktivitas undian beberapa menit. Restart tetap dilakukan karena template login/admin perlu dimuat ulang; tidak ada undian yang sedang berjalan saat restart.
- **Deploy ke server 72:** commit kode `e1ebddd` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`; `npm ci --omit=dev`; `systemctl restart undian-lucky`; service active; log start menampilkan "Undian Kendaraan Dinas UNJANI berjalan di http://127.0.0.1:3000".
- **State produksi sebelum dan sesudah restart identik:** `status = running`, `drawn = 2/9`, `runId = 7`, `variant = 'roda-lambat'`, `nextUnit = 'Fakultas Teknik'`. Tidak ada hasil atau konfigurasi yang hilang; acara berlanjut dari undian ke-3. Sesi admin di memori berakhir karena restart; login admin berhasil kembali.
- **Verifikasi produksi tanpa memanggil spin nyata:**
  - Halaman nyata yang sedang berjalan: judul "Undian Kendaraan Dinas UNJANI - Roda Undian Lambat", eyebrow "SEREMONI UNDIAN", H1 "UNDIAN KENDARAAN DINAS UNJANI", tidak ada teks "Undian Hadiah"; hub memakai `/img/logo-unjani.png` termuat 512 px, tampil 116 px, 0 SVG bintang; rail "RODA UNDIAN LAMBAT"; "Undian ke-3 dari 9" + "Fakultas Teknik"; "Sisa 7 hadiah"; tanpa overflow; 0 error. **Tidak ada spin nyata yang dijalankan saat verifikasi.**
  - Pratinjau Roda cepat: modal **HADIAH 01**; plakat `HASIL UNDIAN · HADIAH 01`; setelah modal ditutup, segmen di bawah jarum (puncak roda) adalah **HADIAH 01**, sama dengan badge; `aria-describedby` memuat `resultHadiah`.
  - Pratinjau Kartu (reduced motion): badge **HADIAH 01**; tanpa overflow.
  - Login: judul "Masuk Admin · Undian Kendaraan Dinas UNJANI", eyebrow "SEREMONI UNDIAN", H1 baru. Admin: 12 opsi, pilihan aktif "12 · Roda Undian Lambat", tanpa teks lama, tanpa overflow.
  - State prod sesudah seluruh verifikasi tetap `running`, `drawn 2/9`, `runId 7`, `variant roda-lambat`, `nextUnit Fakultas Teknik`; tidak berubah.
- **Allowlist IP, TLS, database, `.env`, dan `dev.screen.unjani.ac.id` tidak berubah.**
- **Bukti gambar produksi:** [produksi-kendaraan-dinas.png](screenshots/produksi-kendaraan-dinas.png), [produksi-roda-hadiah.png](screenshots/produksi-roda-hadiah.png), [produksi-roda-after.png](screenshots/produksi-roda-after.png), [produksi-admin-12-varian.png](screenshots/produksi-admin-12-varian.png), [produksi-login-kendaraan.png](screenshots/produksi-login-kendaraan.png), [produksi-admin-kendaraan.png](screenshots/produksi-admin-kendaraan.png).
- **Tindakan operator:** muat ulang tab layar depan sekali agar guard 16 dan teks baru termuat; login ulang admin karena restart. Acara tetap berjalan dari undian ke-3 (Fakultas Teknik). Roda Lambat tetap menjadi tampilan aktif; label segmen dan HADIAH di plakat/modal mengikuti jarum. Tombol Jeda animasi tetap tersedia selama putaran 35 detik.

## 25. Amendemen 2026-12-17: Hapus Status Sibuk dan Tombol Jeda Animasi

Operator meminta saat roda diputar tidak ada tulisan **"Roda berputar lambat dan makin melambat…"** dan tidak ada tombol **"Jeda animasi"**. Mode antislop tetap **DURING**; permintaan operator ini merupakan pengecualian sadar terhadap kontrol jeda untuk gerak panjang.

### 25.1 Perubahan

- **Status sibuk Roda Lambat:** `busyText` di `public/js/variants/index.js` dikosongkan. `setStatus(variant.busyText)` kini mengosongkan `#statusText` selama 35 detik putaran; tidak ada teks status yang tampil. Ruang status tetap disediakan (`min-height` sekitar 50 px desktop, 43 px mobile) sehingga tinggi panel tidak melompat. `revealText` "Penunjuk mengunci hasil…" tetap tampil singkat saat reveal 1,4 detik, lalu modal.
- **Tombol Jeda dihapus dari UI:** markup `<button id="pauseButton">` dihapus dari `public/index.html`; properti `pauseControl` dihapus dari Roda Undian Lambat dan Kartu Terpilih. Karena tombol tidak ada, `updatePauseButton()` berhenti di guard null dan tombol tidak pernah dirender; tidak ada elemen `#pauseButton` atau `.pause-button` di DOM. Metode `pause`/`resume` internal panggung tetap ada tetapi tidak lagi memiliki pemicu UI.
- **Deskripsi admin:** Kartu Terpilih tidak lagi menyebut tombol Jeda; Roda Undian Lambat menjelaskan putaran "berhenti sendiri di penunjuk" dan "berjalan sampai selesai tanpa tombol jeda".
- **Test:** asersi front ditambah `assert.doesNotMatch(html, /Jeda animasi|pauseButton/)`.
- **Guard:** `--choreo-version: 17`; `_shared.js` 17.
- **Tidak berubah:** durasi Roda Lambat 35 detik + reveal 1,4 detik, Kartu 10 detik, HADIAH 0X yang mengikuti jarum, logo UNJANI di pusat roda, fanfare semua varian, tombol suara, reduced motion, backend, data acara.
- **Dokumentasi:** README diperbarui; gambar baru `roda-lambat-spinning.png`, `roda-lambat-mobile-spinning.png`, `kartu-10-spinning.png`, `kartu-10-mobile-spinning.png`; gambar lama dengan tombol Jeda tetap disimpan sebagai arsip historis bagian 22 dan 23.

### 25.2 Verifikasi browser (salinan kerja, data uji)

- **Roda Lambat 1920, putaran penuh:**
  - Idle: status "Mode pratinjau: coba animasi tanpa mengubah acara."; 0 tombol jeda; tinggi panel 455 px.
  - Saat berputar 1,6 detik dan 4,1 detik: `#statusText` kosong (`""`), tidak ada teks "Roda berputar lambat..." atau "Jeda animasi" di body; 0 elemen `#pauseButton`/`.pause-button`; tinggi panel tetap **455 px**; tidak ada overflow; tombol Putar tetap menampilkan spinner.
  - Putaran selesai; modal **SELAMAT!** dengan HADIAH 08; status akhir "Mode pratinjau: animasi selesai."; 0 error.
- **Roda Lambat mobile 390:** idle status normal; saat berputar status kosong, 0 tombol jeda, tinggi panel 338 px (dari 339), tanpa overflow; screenshot `roda-lambat-mobile-spinning.png`.
- **Kartu Terpilih (reduced, 1280):** 0 tombol jeda; tidak ada teks "Jeda animasi"; modal HADIAH 01; 0 error.
- **Guard 17:** sentinel 16 disuntikkan; reload otomatis; versi 17; satu panggung; 0 tombol jeda.
- **Error:** 0 page error dan 0 console error.
- **Test:** 35/35 lulus (termasuk larangan `Jeda animasi|pauseButton` di HTML); audit 0 vulnerability; file JS lulus `node --check`.

### 25.3 antislop Delivery Gate (lingkup: penghapusan status sibuk dan tombol Jeda)

Laporan **scoped**; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada em dash di copy baru; justru teks sibuk yang dikeluhkan dihapus.
- **R-03 PASS:** 390 dan 1920 diuji; ruang status tetap sehingga panel tidak melompat; tanpa overflow; tombol Putar tetap 44 px+ dan fokus terlihat.
- **R-17 PASS:** tidak ada data atau angka baru; status kosong berarti tidak ada klaim yang belum terverifikasi.
- **R-23 PASS:** tidak ada aset baru.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tidak ada warna teks baru; status kosong tidak menimbulkan kontras rendah.
- **R-26 PASS:** kontrol yang tersisa tetap berfungsi: Putar, Tarik Kartu, Suara, modal, Lanjut/Tutup, Escape. Tombol Jeda dihapus atas permintaan operator, bukan rusak.
- **R-27 PASS:** idle, berputar, hasil, pratinjau, reduced motion, error; tombol jeda tidak ada di semua state; status kembali normal setelah modal ditutup.
- **R-32 PASS:** tidak ada tombol Jeda untuk dijangkau keyboard; tidak ada trap fokus; tab order menjadi progres, Putar, Suara (tanpa elemen tersembunyi yang dapat difokus); status `aria-live` tetap ada dan kosong selama sibuk.
- **R-33 PASS:** perubahan di sumber; test diperbarui; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test, Roda Lambat 35 detik penuh, mobile 390, Kartu reduced, guard 17; 0 error.
- **R-36, R-38 PASS:** tinggi panel, jumlah tombol, dan teks status diukur; tidak ada klaim tanpa bukti.
- **R-37 PASS:** arah visual tetap; panel justru lebih tenang selama putaran panjang.
- **R-39 (pengecualian terdokumentasi):** gerak 35 detik dan 10 detik kini **tidak memiliki kontrol jeda** karena operator secara eksplisit meminta tombol "Jeda animasi" dihapus. Reduced motion tetap melewati koreografi panjang; suara tidak autoplay; mute tetap; tidak ada loop. Bila operator ingin kontrol jeda kembali, tombol dan `pauseControl` dapat dipulihkan dari riwayat git.
- **R-40 PASS:** tanpa aset/skrip baru; perilaku suara dan fanfare tidak berubah.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: operator menginginkan panggung yang bersih tanpa teks proses dan tombol tambahan selama seremoni; teks sibuk dan tombol Jeda dihapus tanpa mengubah durasi, label HADIAH, logo, atau suara.
  - **R-19 PASS:** keputusan sadar operator; reduced motion tetap ada. **R-12/R-13 PASS:** tidak ada gaya baru. **R-06/R-08 PASS:** tipografi dan panah tidak berubah.
- **Liveliness PASS:** panel lebih tenang; fokus tetap pada roda dan tombol Putar; tidak ada elemen pengisi pengganti.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 semua kontrol tersisa berfungsi; C-3 tidak ada bagian pengisi; C-4 desktop/mobile/Kartu/reduced/guard diuji; C-5 bukti terukur. R-04, R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** ruang status tetap mencegah layout shift; tanpa emoji; copy Indonesia; mobile tanpa overflow; markup tombol dihapus, bukan sekadar disembunyikan.

**Blok di luar edit:** logika spin/backend, durasi, HADIAH, logo hub, fanfare, allowlist IP, ringkasan, database.

### 25.4 Deployment

- **Konteks acara:** saat deploy, acara produksi sedang berjalan (`runId 7`, `drawn 2/9`, tampilan `roda-lambat`, giliran berikutnya Fakultas Teknik). Tidak ada undian baru sejak 14:14 WIB; restart dilakukan setelah acara tidak aktif beberapa puluh menit. Tidak ada undian yang sedang berjalan saat restart.
- **Deploy ke server 72:** commit kode `c87aa5d` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`; `npm ci --omit=dev`; `systemctl restart undian-lucky`; service active. Aset: `/index.html` 200 (6.258 byte, tanpa tombol pause), `/js/variants/index.js` 200, `/variants.css` 200.
- **State produksi sebelum dan sesudah restart identik:** `status = running`, `drawn = 2/9`, `runId = 7`, `variant = 'roda-lambat'`, `nextUnit = 'Fakultas Teknik'`. Acara tetap berlanjut dari undian ke-3. Sesi admin di memori berakhir karena restart; login admin tetap berhasil.
- **Verifikasi produksi tanpa spin nyata:**
  - Halaman nyata: judul "Undian Kendaraan Dinas UNJANI - Roda Undian Lambat", H1 dan eyebrow baru, hub logo termuat, "Undian ke-3 dari 9" + "Fakultas Teknik"; status idle "Tekan Putar untuk memutar roda lambat."; **0 elemen `#pauseButton`/`.pause-button`**, tidak ada teks "Jeda animasi" atau "Lanjutkan animasi"; tidak ada teks "Roda berputar lambat"; tinggi panel 455 px; tanpa overflow; 0 error.
  - Pratinjau Roda Lambat penuh 35 detik: saat berputar 1,7 detik dan 4,3 detik, `#statusText` kosong (`""`), 0 tombol jeda, tidak ada teks sibuk lama, tinggi panel tetap **455 px**, tanpa overflow. Modal **SELAMAT!** dengan **HADIAH 06**; status akhir "Mode pratinjau: animasi selesai."; 0 error.
  - Mobile 390 saat berputar: status kosong, 0 tombol jeda, tinggi panel **338 px**, tanpa overflow; screenshot `produksi-roda-mobile-bersih.png`.
  - Admin: 12 opsi; pilihan aktif tetap "12 · Roda Undian Lambat"; deskripsi Roda Lambat "berhenti sendiri di penunjuk" dan "berjalan sampai selesai tanpa tombol jeda"; deskripsi Kartu tidak lagi menyebut Jeda; tidak ada teks "Undian Hadiah"; tanpa overflow.
  - State prod sesudah seluruh verifikasi tetap `running`, `drawn 2/9`, `runId 7`, `variant roda-lambat`, `nextUnit Fakultas Teknik`; tidak berubah.
- **Allowlist IP, TLS, database, `.env`, dan `dev.screen.unjani.ac.id` tidak berubah.**
- **Bukti gambar produksi:** [produksi-kendaraan-bersih.png](screenshots/produksi-kendaraan-bersih.png), [produksi-roda-bersih.png](screenshots/produksi-roda-bersih.png), [produksi-roda-bersih-modal.png](screenshots/produksi-roda-bersih-modal.png), [produksi-roda-mobile-bersih.png](screenshots/produksi-roda-mobile-bersih.png), [produksi-admin-12-varian.png](screenshots/produksi-admin-12-varian.png).
- **Tindakan operator:** muat ulang tab layar depan sekali dan login ulang admin karena restart. Acara berlanjut dari undian ke-3 (Fakultas Teknik). Selama Roda Lambat berputar, panel bersih tanpa teks proses dan tanpa tombol Jeda; roda berhenti sendiri di penunjuk, plakat dan modal menampilkan HADIAH yang sama dengan jarum. Tombol suara tetap ada.

## 26. Amendemen 2026-12-17: Kartu Hasil - MOBIL + Tahun sebagai Informasi Utama, Fakultas Kecil di Bawah

Operator meminta pada kartu hasil nama fakultas diletakkan di bawah dan dikecilkan, sedangkan **Mobil** dibesarkan dan **tahun** dibuat bold; keduanya menjadi informasi utama yang di-highlight. Mode antislop tetap **DURING**.

### 26.1 Perubahan

- **Urutan modal baru (`public/index.html`):** logo, eyebrow, SELAMAT!, divider, **HADIAH 0X**, blok hadiah besar, **nama Unit Kerja kecil di bawahnya**, tombol. `aria-describedby` diubah menjadi `resultHadiah resultPrize resultFaculty` agar pembaca layar menerima informasi utama lebih dulu.
- **Struktur hadiah:** `#resultPrize` kini berisi `<span class="result-prize-model">` dan `<span class="result-prize-year">`. Placeholder awal "Mobil" / "Tahun" tidak memuat tahun nyata; tahun hadiah tidak di-hardcode di aset front.
- **Pemecahan label saat runtime (`front.js`):** `setResultPrize(label)` memisahkan kata terakhir sebagai tahun/detail. "Mobil 2026" menjadi model "Mobil" + tahun "2026"; "Mobil 2023" menjadi "Mobil" + "2023"; label pratinjau "Mobil Contoh" menjadi "Mobil" + "Contoh" (detail ikut disorot). `textContent` gabungan tetap "Mobil 2026", "Mobil 2023", atau "Mobil Contoh".
- **Tipografi baru (`style.css`):** `.result-prize` menjadi blok sorotan berlatar krem-emas lembut dengan border emas; `.result-prize-model` **bold 700**, 73,6 px di 1920, 42,9 px di 390, 35,2 px di 320; `.result-prize-year` **bold 800** DM Sans, 48 px di 1920, 27,3 px di 390, 23,2 px di 320, di atas sorotan emas solid `#F5C518` dengan teks `#052416`; `.result-faculty` kecil, muted `#4F6357`, weight 600, 17,92 px di 1920, 15,6 px di 390, 15,2 px di 320, di bawah hadiah. Tombol Lanjut sedikit dirapatkan pada mobile.
- **HADIAH di baris sendiri:** `.result-hadiah` diubah dari `inline-flex` ke `display: flex; width: fit-content` agar badge berada di atas blok hadiah pada semua lebar. Tanpa ini, di desktop badge dan blok MOBIL duduk sejajar (terdeteksi saat verifikasi).
- **Tanpa tahun hardcode:** placeholder HTML memakai "Tahun"; `setResultPrize` mengisi dari payload server. Test privasi "tidak memuat tahun hadiah" tetap lulus.
- **Test:** ditambah asersi kelas `result-prize-model`, `result-prize-year`, dan urutan `#resultPrize` sebelum `#resultFaculty`.
- **Guard:** `--choreo-version: 18`; `_shared.js` 18.
- **Tidak berubah:** HADIAH 0X yang mengikuti jarum, logo hub, fanfare, tombol suara, durasi Roda Lambat/Kartu, tanpa tombol Jeda, backend, data.
- **Dokumentasi:** README, laporan ini, addendum spec/plan; gambar baru `modal-hasil-desktop.png`, `modal-hasil-mobile.png`, `modal-hasil-320.png`; `kartu-10-modal.png` diperbarui; gambar modal lama tetap sebagai arsip historis bagian 22-25.

### 26.2 Verifikasi browser (salinan kerja, data uji)

- **Roda nyata 1920 (data uji):** HADIAH 01, hadiah **Mobil 2026**, fakultas "Fakultas Sains dan Informatika". Urutan vertikal: HADIAH 515-544 px, blok hadiah 554-655 px, fakultas 669-693 px, tombol 719-784 px; `orderOk = true`. Model "Mobil" **73,6 px, weight 700**; tahun "2026" **48 px, weight 800**, latar `rgb(245, 197, 24)`; fakultas **17,92 px, weight 600**, warna muted. Kartu 760×570 px; dialog 570 px di viewport 1080; tombol terlihat; tanpa scroll/overflow.
- **390×844 (Roda nyata):** HADIAH 03, Mobil 2026, "Fakultas Ilmu dan Teknologi Kesehatan". Urutan 404 → 442 → 515 → 554 px; orderOk true. Model 42,9 px/700; tahun 27,3 px/800; fakultas 15,6 px/600. Kartu 367×425 px; tombol terlihat; tanpa overflow. Kasus terburuk "Fakultas Ilmu Sosial dan Ilmu Politik" + Mobil 2026: kartu tetap 425 px, tombol terlihat, dialog muat, tanpa overflow.
- **320×568 (pratinjau reduced):** HADIAH 01, Mobil Contoh (model "Mobil" + detail "Contoh" ikut disorot), Fakultas Contoh. Urutan 259 → 297 → 363 → 422 px; orderOk true. Model 35,2 px/700; tahun 23,2 px/800; fakultas 15,2 px/600. Kartu 301×439 px; tombol terlihat pada 568 px; tanpa overflow. Kasus terburuk fakultas panjang: kartu 439 px, tombol tetap terlihat dan dialog muat.
- **Kartu reduced 1280:** Mobil Contoh + Fakultas Contoh; orderOk true; kartu 760×557 px; tanpa overflow.
- **Catatan perbaikan:** percobaan pertama menempatkan HADIAH sejajar dengan blok MOBIL di desktop karena keduanya `inline-flex`; `orderOk` gagal di 1920 dan 1280. Setelah `.result-hadiah` dibuat block-level (`display:flex; width:fit-content`), seluruh lebar mengembalikan `orderOk = true`.
- **Kontras:** tahun `#052416` di atas `#F5C518` sekitar **10,6:1**; fakultas `#4F6357` di atas putih sekitar **6,5:1**; model gelap di atas krem-emas di atas 10:1.
- **Test:** 35/35 lulus; audit 0 vulnerability; seluruh file JS lulus `node --check`; 0 page/console error.

### 26.3 antislop Delivery Gate (lingkup: hierarki kartu hasil)

Laporan **scoped**; blok di luar edit tidak berubah.

- **R-02 PASS:** tanpa em dash di copy baru; judul "SELAMAT!", "HADIAH", "MOBIL", nama fakultas, tombol tetap jelas.
- **R-03 PASS:** 320×568, 390×844, 1280×900, 1920×1080 diuji, termasuk fakultas terpanjang; modal, badge, hadiah, tombol muat; tanpa overflow/scroll.
- **R-17 PASS:** tahun hadiah berasal dari payload server; tidak di-hardcode di HTML/JS; test privasi lulus. Angka ukuran tipografi diukur dari computed style.
- **R-23 PASS:** tidak ada aset baru; logo, font self-hosted, dan gaya emas-hijau yang ada dipakai ulang.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tahun 10,6:1; fakultas 6,5:1; model di atas 10:1; tombol tetap kontras.
- **R-26 PASS:** tombol Lanjut/Tutup, Escape, fokus autofocus, dan seluruh kontrol lain tetap berfungsi.
- **R-27 PASS:** state pratinjau ("PRATINJAU TAMPILAN"/"Tutup pratinjau"), nyata ("UNDIAN KE-n SELESAI"/"Lanjut"/"Lihat Ringkasan"), Roda, Kartu, 320, reduced motion; label "Mobil Contoh" tetap terpecah benar.
- **R-32 PASS:** `aria-describedby` mengikuti urutan visual: HADIAH, hadiah, fakultas; `textContent` hadiah tetap utuh ("Mobil 2026"); tombol autofocus tidak berubah.
- **R-33 PASS:** perubahan di sumber; test dan addendum diperbarui; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test; Roda nyata 1920/390, 320, Kartu 1280, fakultas panjang, guard 18; 0 error.
- **R-36, R-38 PASS:** ukuran font, weight, posisi, tinggi kartu, dan kontras diukur/dihitung; tangkapan layar diperiksa.
- **R-37 PASS:** arah visual tetap putih-hijau-emas; hierarki berubah agar hadiah menjadi fokus dan fakultas menjadi pendukung; sorotan tahun memakai emas yang sama dengan tombol.
- **R-39 PASS:** tidak ada gerak baru; tanpa tombol Jeda tetap sesuai permintaan operator; reduced motion tidak berubah.
- **R-40 PASS:** tanpa aset/skrip eksternal; tanpa media baru.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: hadiah kendaraan adalah hasil yang paling dinanti, jadi "MOBIL" dan tahun menjadi fokus terbesar; nama fakultas tetap tersedia sebagai konteks pemenang tetapi tidak lagi bersaing sebagai judul.
  - **R-19 PASS:** tidak ada gerak tambahan. **R-04 PASS:** logo dan HADIAH tetap. **R-12/R-13 PASS:** tidak ada bayangan/glow/gradien baru; tahun memakai blok emas solid; blok hadiah memakai latar datar. **R-06 PASS:** Sora dan DM Sans sudah dipakai; ukuran muat. **R-08 PASS:** panah tidak berubah.
- **Liveliness PASS:** satu fokus jelas (MOBIL + tahun), badge HADIAH dan nama fakultas menjadi pendukung; tidak ada elemen pengisi. **Craftsmanship PASS:** C-1 alasan jelas; C-2 kontrol berfungsi; C-3 tanpa pengisi; C-4 seluruh state/lebar diuji; C-5 pengukuran nyata. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** hierarki visual dan urutan DOM sejalan; tanpa emoji; copy Indonesia; mobile tanpa overflow; pemecahan label aman untuk label satu kata maupun "Mobil Contoh".

**Blok di luar edit:** HADIAH yang mengikuti jarum, logo hub, fanfare, suara, durasi, backend, data, allowlist.

### 26.4 Deployment

- **Konteks:** acara produksi sudah **selesai** (`status = finished`, `drawn 9/9`, `runId 8`, `variant = roda-lambat`); tidak ada undian berjalan. Perubahan hanya aset statis front (HTML, CSS, JS), test, dan dokumen; tidak ada perubahan backend, EJS admin/login, atau dependensi.
- **Deploy ke server 72:** commit kode `ea2c731` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`; **tanpa restart**, tanpa `npm ci`; service tetap active dan sesi admin tidak terganggu. Pemeriksaan statis: `public/index.html` memuat `result-prize-model`, `public/style.css` memuat `result-prize-year`, `public/js/front.js` memuat `setResultPrize`; `/index.html` 200, `/style.css` 200.
- **State produksi sebelum dan sesudah deploy identik:** `finished`, `drawn 9/9`, `runId 8`, `variant roda-lambat`, `nextUnit null`.
- **Verifikasi produksi (pratinjau aman, tanpa spin nyata):**
  - 1920, `?preview=roda`: HADIAH 03, "Mobil Contoh" (model "Mobil" + detail "Contoh"), "Fakultas Contoh"; urutan 515 → 554 → 669 → 719 px; `orderOk = true`; model 73,6 px/700; tahun 48 px/800 dengan latar `rgb(245, 197, 24)`; fakultas 17,92 px/600; kartu 760×570 px; tombol terlihat; dialog muat; tanpa overflow.
  - 390, `?preview=roda` reduced: HADIAH 01; urutan 404 → 442 → 515 → 554 px; `orderOk = true`; model 42,9 px/700; tahun 27,3 px/800; fakultas 15,6 px/600; kartu 367×425 px; tombol terlihat; tanpa overflow.
  - `aria-describedby = "resultHadiah resultPrize resultFaculty"`; 0 error browser.
- **Allowlist IP, TLS, database, `.env`, `dev.screen.unjani.ac.id`, dan service tidak berubah.**
- **Bukti gambar produksi:** [produksi-modal-hasil.png](screenshots/produksi-modal-hasil.png), [produksi-modal-hasil-390.png](screenshots/produksi-modal-hasil-390.png). Gambar data uji nyata: [modal-hasil-desktop.png](screenshots/modal-hasil-desktop.png) (Mobil 2026), [modal-hasil-mobile.png](screenshots/modal-hasil-mobile.png), [modal-hasil-320.png](screenshots/modal-hasil-320.png).
- **Tindakan operator:** muat ulang tab layar depan sekali agar guard 18 dan tampilan kartu hasil baru termuat. Tidak perlu login ulang admin karena service tidak di-restart. Acara sudah selesai 9/9; hasil dan ringkasan tidak berubah.

## 27. Amendemen 2026-12-17: Jarum Roda Berlogo UNJANI dan Bergerak Realistis

Operator meminta bintang pada pin/jarum Roda diganti logo UNJANI, dan jarum dibuat bergerak dengan animasi agar lebih realistis. Mode antislop tetap **DURING**.

### 27.1 Perubahan

- **Kepala jarum berlogo:** bintang di kepala penunjuk (`roda.js`, SVG `roda-pointer`) dihapus; diganti `<image href="/img/logo-unjani.png">` 32×32 dalam lingkaran putih-emas (r 17) dengan `clipPath` lingkaran r 15,5. Gradien `rodaPointerLeaf` yang hanya untuk bintang dihapus. Bintang di pusat roda sudah diganti logo pada amendemen 24.
- **Gerak jarum realistis:** animasi WAAPI satu kali `animate(pointer, ...)` yang sebelumnya berjalan 950 ms lalu menahan jarum (fill `both`) dihapus. `frame()` yang sudah berjalan selama putaran kini memanggil `drivePointer(now, instantSpeed, direction)` setiap frame: pivot atas (`transform-origin: 50% 8%`), ayunan sudut ± beberapa derajat, angkatan vertikal kecil, dan kemiringan searah laju roda; amplitudo dan frekuensi mengikuti kecepatan roda dan mereda saat roda melambat. Transform diatur inline (transform-only, tanpa mengubah layout).
- **CSS:** `.vm-roda.is-spinning .roda-pointer` memakai `animation: none` (inline transform yang bekerja); `@keyframes roda-pointer-buzz` dihapus. Idle tetap tenang; reveal tetap memakai `roda-pointer-pop`; `pointer.style.transform` dibersihkan saat spin selesai, reset, dan sebelum putaran baru.
- **Reduced motion:** aturan `@media (prefers-reduced-motion: reduce)` yang ada mematikan animasi dan membekukan jarum; inline transform hanya diisi selama spin, yang dilewati pada reduced motion.
- **Guard:** `--choreo-version: 19`; `_shared.js` 19. Tanpa aset baru; logo yang sudah ada dipakai ulang.
- **Dokumentasi:** README; laporan ini; addendum spec/plan; gambar baru `jarum-roda-logo.png`, `jarum-roda-gerak.png`; `roda-undian.png`, `roda-lambat-spinning.png`, `roda-lambat-mobile-spinning.png`, `halaman-utama-desktop.png`, `12-varian.png` diperbarui.

### 27.2 Verifikasi browser (salinan kerja, data uji)

- **Logo pada jarum:** di Roda dan Roda Lambat, `.roda-pointer image` ada dengan `href="/img/logo-unjani.png"`; path bintang lama (`M40 23.5 ...`) tidak ada (0). Ukuran jarum 83×108 px di 1920 dan 37×47 px di 390; logo terlihat dalam medali putih berbingkai emas (lihat `jarum-roda-logo.png`).
- **Roda cepat (data uji nyata):** 10 sampel berturut-turut (90 ms) selama putaran menghasilkan **10 transform inline berbeda**; tilt -1,14° sampai +11,02°; angkatan 0,1-2,0%; animasi CSS `none` (inline transform yang menggerakkan). Setelah reveal, inline transform kosong, modal HADIAH 06 tampil, 0 error.
- **Roda Lambat (pratinjau 35 detik, sampel berulang):**
  - 1,5 dtk: 9/9 sampel berbeda, tilt -2,23°..8,22°.
  - 6 dtk: 9/9 berbeda, tilt 0,07°..8,63°.
  - 12 dtk: 9/9 berbeda, tilt -2,89°..5,00°.
  - 20 dtk: 7/9 berbeda, tilt -1,53°..3,42°.
  - 30 dtk: 4/9 berbeda, tilt 0,95°..3,48°.
  - Gerak berlanjut sepanjang putaran (bukan hanya 950 ms pertama); amplitudo mengecil saat kecepatan roda turun. Satu sampel terakhir kosong saat putaran mendekati selesai dan inline transform dibersihkan.
- **Mobile 390:** jarum 37 px; 8/8 sampel berbeda; tilt 6,88°..10,86°; tanpa overflow; logo pada jarum terlihat.
- **Reduced motion:** tidak ada gerak jarum; aturan reduced motion tetap mematikan animasi.
- **Guard 19:** sentinel 18 disuntikkan; reload otomatis; versi 19; satu panggung.
- **Error:** 0 page error dan 0 console error.
- **Test:** 35/35 lulus; audit 0 vulnerability; seluruh file JS lulus `node --check`.
- **Bukti visual:** `jarum-roda-logo.png` (close-up logo pada kepala jarum) dan `jarum-roda-gerak.png` (strip posisi jarum: diam, Roda cepat, Lambat 1,5 / 12 / 30 dtk).

### 27.3 antislop Delivery Gate (lingkup: jarum Roda)

Laporan **scoped**; blok di luar edit tidak berubah.

- **R-02 PASS:** tanpa copy baru di UI; label HADIAH dan teks lain tidak berubah.
- **R-03 PASS:** 1920 dan 390 diuji; jarum tetap di dalam panggung; tidak ada overflow; tombol dan panel tidak berubah.
- **R-17 PASS:** tidak ada data baru; gerak diuji dengan pengukuran transform nyata.
- **R-23 PASS:** tanpa aset baru; logo resmi UNJANI yang ada dipakai ulang di kepala jarum.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** logo gelap di atas medali putih berbingkai emas; kontras crest terhadap putih tinggi; tidak ada teks baru.
- **R-26 PASS:** tombol Putar, Suara, modal, Escape tetap; jarum murni dekoratif (`aria-hidden`), tidak menangkap pointer.
- **R-27 PASS:** idle, berputar cepat, lambat 35 detik, reveal, reduced motion; transform dibersihkan di semua akhir state; tidak ada sisa gaya.
- **R-32 PASS:** jarum `aria-hidden` dan `pointer-events: none`; tidak ada kontrol keyboard baru; fokus tidak berubah.
- **R-33 PASS:** perubahan di sumber; test dan addendum; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test, Roda cepat, Roda Lambat 30+ detik, mobile 390, reduced, guard 19; 0 error.
- **R-36, R-38 PASS:** jumlah transform berbeda, rentang tilt, ukuran jarum, dan durasi diukur; bukti gambar diperiksa.
- **R-37 PASS:** arah visual tetap emas-hijau; logo UNJANI kini konsisten di pusat roda dan kepala jarum; gerak jarum meniru pin yang terpental pegs lalu mereda.
- **R-39 PASS:** gerak jarum diminta operator dan hanya berlangsung selama putaran; reduced motion mematikan seluruh animasi; tidak ada autoplay suara; tanpa loop idle (jarum diam saat idle); tanpa tombol Jeda sesuai permintaan bagian 25.
- **R-40 PASS:** tanpa aset/skrip eksternal; tanpa timer/listener baru; transform-only di dalam rAF yang sudah ada; tidak ada layout shift.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: logo pada kepala jarum menyatukan identitas UNJANI di titik penunjuk, dan gerak jarum yang mengikuti kecepatan roda membuat mekanisme terasa fisik, bukan gambar statis.
  - **R-19 PASS:** gerak tambahan hanya selama putaran yang diminta; reduced motion tetap. **R-04 PASS:** logo resmi di kepala jarum dan pusat roda; bintang lama hilang dari kedua titik. **R-12/R-13 PASS:** tidak ada bayangan/glow/gradien baru; memakai gradien jarum yang sudah ada dan medali solid. **R-06 PASS:** Sora/DM Sans tetap. **R-08 PASS:** panah tidak berubah.
- **Liveliness PASS:** jarum menjadi elemen fisik yang hidup; pusat roda tetap tenang; tidak ada dekorasi pengisi baru.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 semua kontrol tetap berfungsi; C-3 tidak ada bagian pengisi; C-4 state/lebar/reduced diuji; C-5 pengukuran transform nyata. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tanpa emoji; copy tidak berubah; mobile tanpa overflow; animasi transform-only di loop yang sudah ada; pembersihan inline transform di semua akhir state; tidak ada animasi ganda pada jarum.

**Blok di luar edit:** pusat roda (logo sudah ada), HADIAH, modal, fanfare, suara, durasi, backend, data, allowlist.

### 27.4 Deployment

- **Konteks:** saat deploy, operator sudah memulai acara baru: `running`, `drawn 0/9`, `runId 9`, tampilan `roda-lambat`, giliran berikutnya Fakultas Ilmu Sosial dan Ilmu Politik. Karena perubahan hanya aset statis (JS varian Roda, CSS, guard), deploy dilakukan **tanpa restart** dan tanpa `npm ci`; service tetap active, sesi admin tidak terganggu, dan acara tetap berjalan.
- **Deploy ke server 72:** commit kode `289950f` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`. Pemeriksaan statis: `public/js/variants/roda.js` memuat `rodaPointerLogoClip` dan `drivePointer`; `public/variants.css` memuat guard 19; `/js/variants/roda.js` 200 (36.432 byte), `/variants.css` 200 (96.335 byte).
- **State produksi sebelum dan sesudah verifikasi identik:** `running`, `drawn 0/9`, `runId 9`, `variant roda-lambat`, `nextUnit Fakultas Ilmu Sosial dan Ilmu Politik`. **Tidak ada spin nyata yang dijalankan.**
- **Verifikasi produksi (halaman nyata idle + pratinjau):**
  - Halaman nyata: Roda Lambat, "Undian ke-1 dari 9", "Fakultas Ilmu Sosial dan Ilmu Politik"; jarum 83 px dengan `<image href="/img/logo-unjani.png">`, 0 path bintang lama; tidak ada error.
  - Pratinjau Roda cepat: 10/10 sampel transform berbeda dalam 0,9 detik; tilt -3,67°..9,27°; setelah reveal inline transform kosong.
  - Pratinjau mobile 390: jarum 37 px berlogo; 8/8 sampel berbeda; tilt 3,25°..10,88°; tanpa overflow.
  - 0 page/console error.
- **Allowlist IP, TLS, database, `.env`, `dev.screen.unjani.ac.id`, dan service tidak berubah.**
- **Bukti gambar produksi:** [produksi-jarum-idle.png](screenshots/produksi-jarum-idle.png), [produksi-jarum-berputar.png](screenshots/produksi-jarum-berputar.png), [produksi-jarum-mobile.png](screenshots/produksi-jarum-mobile.png). Close-up dan strip gerak dari data uji: [jarum-roda-logo.png](screenshots/jarum-roda-logo.png), [jarum-roda-gerak.png](screenshots/jarum-roda-gerak.png).
- **Tindakan operator:** muat ulang tab layar depan sekali agar guard 19, logo pada kepala jarum, dan gerakan jarum baru termuat. Acara tetap berjalan dari undian ke-1 (Fakultas Ilmu Sosial dan Ilmu Politik); tidak perlu login ulang admin.

## 28. Amendemen 2026-12-17: Hapus Nama Unit Kerja Giliran Berikutnya dari Panel

Operator meminta baris `<p class="round-faculty" id="roundFaculty">Fakultas Teknik</p>` dihapus dari layar depan. Mode antislop tetap **DURING**.

### 28.1 Perubahan

- **HTML:** `<p class="round-faculty" id="roundFaculty" hidden></p>` dihapus dari panel kontrol `public/index.html`. Panel giliran kini hanya berisi nomor undian, tombol suara, area status, tombol aksi, dan sisa hadiah.
- **Front:** konstanta `roundFaculty` dihapus; `setRoundLine(round)` kini hanya memperbarui nomor undian; `renderProgress` tidak lagi membaca `state.nextUnit` untuk panel. Tidak ada error null karena tidak ada lagi referensi ke elemen yang hilang.
- **CSS:** aturan `.round-faculty` dihapus dari `public/style.css`.
- **API tetap:** `nextUnit` tetap dihitung server dan dikirim di `GET /api/state`/`POST /api/spin` untuk kompatibilitas dan pemakaian lain; front tidak menampilkannya di panel. Nama Unit Kerja tetap muncul di modal hasil (kecil di bawah hadiah) dan ringkasan.
- **Guard:** `--choreo-version: 20`; `_shared.js` 20. Test front ditambah `assert.doesNotMatch(html, /roundFaculty|round-faculty/)`.
- **Dokumentasi:** README (panel ringkas, `nextUnit`, batasan) dan laporan ini diperbarui; gambar `panel-tanpa-fakultas.png`, `12-varian.png`, `roda-undian.png`, `halaman-utama-desktop.png`, `roda-lambat-spinning.png`, `roda-lambat-mobile-spinning.png` diperbarui.

### 28.2 Verifikasi browser (salinan kerja, data uji)

- **API:** `nextUnit` masih `"Fakultas Kedokteran"` (tidak dihapus dari server); `#resultFaculty` masih ada di modal.
- **Roda Lambat 1920 idle:** `#roundFaculty`/`.round-faculty` = **0**; teks panel: "Undian ke-1 dari 9 Suara aktif Tekan Putar untuk memutar roda lambat. Putar SISA HADIAH 9"; tidak ada kata "Fakultas" di panel; tinggi panel **424 px**; tanpa overflow.
- **Roda Lambat 1920 saat berputar:** tetap 0 elemen; teks panel "Undian ke-1 dari 9 Suara aktif Putar SISA HADIAH 9"; tinggi 424 px; tanpa overflow.
- **Mobile 390 saat berputar:** 0 elemen; tinggi panel **311 px**; tanpa overflow.
- **Dua belas varian (1920, reduced motion):** semuanya `roundFacultyCount = 0`, `hasFacultyInPanel = false`, baris giliran "Undian ke-1 dari 9", tanpa overflow.
- **Modal hasil tetap:** Kartu reduced menampilkan `#resultFaculty` "Fakultas Contoh" (17,28 px), hadiah "Mobil Contoh", HADIAH 01; penghapusan tidak menyentuh nama fakultas di kartu hasil.
- **Guard 20:** sentinel 19 disuntikkan; reload otomatis; versi 20; satu panggung; 0 elemen lama.
- **Error:** 0 page error dan 0 console error.
- **Test:** 35/35 lulus (termasuk larangan `roundFaculty|round-faculty` di HTML); audit 0 vulnerability; file JS lulus `node --check`.

### 28.3 antislop Delivery Gate (lingkup: penghapusan baris fakultas di panel)

Laporan **scoped**; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada copy baru; justru satu baris teks dihapus.
- **R-03 PASS:** 1920 dan 390 diuji; panel lebih ringkas (424 px / 311 px), tanpa overflow; tombol tetap 44 px+ dan fokus terlihat.
- **R-17 PASS:** tidak ada data/angka baru; API `nextUnit` tetap nyata dan diuji.
- **R-23 PASS:** tidak ada aset baru. **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tidak ada warna/kontras baru; teks yang tersisa tetap kontras.
- **R-26 PASS:** tombol Putar, Suara, modal, Lanjut/Tutup, Escape tetap; tidak ada kontrol yang hilang selain teks.
- **R-27 PASS:** idle, berputar, hasil, pratinjau, selesai, reduced motion; semua varian tidak merender baris fakultas; modal tetap menampilkan fakultas.
- **R-32 PASS:** tidak ada elemen tidak terpakai yang difokus; tab order bersih; nama fakultas di modal tetap dibacakan lewat `aria-describedby`.
- **R-33 PASS:** perubahan di sumber; test dan addendum; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test; 12 varian; Roda Lambat 1920/390; modal Kartu; guard 20; 0 error.
- **R-36, R-38 PASS:** jumlah elemen, teks panel, tinggi panel, dan overflow diukur; bukti gambar diperiksa.
- **R-37 PASS:** arah visual tetap; panel menjadi lebih tenang dan tidak lagi membeberkan nama fakultas sebelum giliran.
- **R-39 PASS:** tidak ada gerak baru; pengaturan Jeda/reduced motion tidak berubah.
- **R-40 PASS:** tanpa aset/skrip eksternal; tidak ada listener baru; satu konstanta dan satu blok CSS dihapus.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: operator tidak ingin nama Unit Kerja giliran berikutnya tampil di panel, jadi elemen, penulisan, dan gayanya dihapus tanpa mengubah data, modal, atau alur undian.
  - **R-19 PASS:** tidak ada gerak tambahan. **R-12/R-13 PASS:** tidak ada gaya baru. **R-06/R-08 PASS:** tipografi dan panah tidak berubah.
- **Liveliness PASS:** panel lebih ringkas; fokus tetap pada nomor undian, tombol Putar, dan sisa hadiah; tidak ada elemen pengisi.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 kontrol berfungsi; C-3 tidak ada sisa kode mati `roundFaculty`; C-4 seluruh varian/lebar/state diuji; C-5 bukti terukur. R-04, R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** panel tidak melompat; mobile tanpa overflow; tidak ada teks pengisi; tidak ada referensi null; `nextUnit` tetap kompatibel di API.

**Blok di luar edit:** API `nextUnit`, modal hasil (termasuk `#resultFaculty`), ringkasan, backend, data, allowlist.

## 29. Amendemen 2026-12-17: Urutan Undian A-Z Berdasarkan Nama Fakultas/Unit Kerja

Operator meminta urutan undian diubah menjadi **A-Z berdasarkan nama fakultas** (Unit Kerja), bukan berdasarkan nama peserta. Mode antislop tetap **DURING**.

### 29.1 Perubahan

- **`startEvent()` di `src/draw.js`:** query peserta aktif diubah dari `ORDER BY name, unit` menjadi **`ORDER BY unit, name`**. Urutan giliran kini mengikuti nama Unit Kerja/fakultas A-Z; Nama hanya pembeda bila dua peserta berasal dari Unit Kerja yang sama.
- **Pratinjau admin di `getAdminPageData()`:** query urutan draft ikut diubah menjadi `ORDER BY unit, name` agar pratinjau sama dengan urutan yang akan dibekukan saat mulai.
- **Pemetaan hadiah:** prewinner Mobil 2023 tetap ditentukan oleh pilihan panitia, tetapi posisi gilirannya mengikuti urutan baru. Dengan data uji: Kartika Sari (Ekonomi dan Bisnis) menjadi giliran 1 dan menerima Mobil 2023; Budi Santoso (Kedokteran) menjadi giliran 5 dan menerima Mobil 2023; tujuh lainnya Mobil 2026 sesuai urutan.
- **Teks admin (`views/admin.ejs`):** subjudul peserta "Urutan undian memakai nama fakultas/Unit Kerja (A–Z)"; pratinjau draft "berdasarkan nama fakultas/Unit Kerja (A–Z); bila Unit Kerja sama, berdasarkan Nama"; saat acara sudah berjalan dijelaskan bahwa urutan dibekukan sejak dimulai dan acara yang sudah berjalan tetap memakai urutan saat dimulai.
- **Test:** `EXPECTED_WINNERS` (turunan `EXPECTED_NAMES`, `EXPECTED_UNITS`, `EXPECTED_YEARS`) diurutkan ulang sesuai nama fakultas; asersi CSV memeriksa baris 1 Kartika Sari (Ekonomi dan Bisnis, Mobil 2023) dan baris 5 Budi Santoso (Kedokteran, Mobil 2023); nama test diperjelas.
- **README/dokumen:** aturan urutan, alur mulai, keamanan, dan desain diperbarui; gambar `admin-urutan-fakultas.png` ditambahkan. Guard tidak berubah (tetap 20) karena tidak ada perubahan aset koreografi/front.
- **Perilaku acara berjalan:** urutan yang sudah dibekukan di `assignments` **tidak diubah otomatis**. Aturan baru berlaku untuk acara yang dimulai dari status draft (setelah Reset Acara bila acara lama sudah berjalan/selesai).

### 29.2 Verifikasi

- **Test otomatis:** 35/35 lulus setelah ekspektasi diperbarui. Test `startEvent` memverifikasi snapshot `assignments` berurutan: Kartika Sari (Ekonomi dan Bisnis), Hana Pertiwi (Farmasi), Fitri Handayani (Ilmu dan Teknologi Kesehatan), Eko Prasetyo (Ilmu Sosial dan Ilmu Politik), Budi Santoso (Kedokteran), Dewi Anggraini (Kedokteran Gigi), Gilang Ramadhan (Sains dan Informatika), Indra Wijaya (Teknik), Joko Susilo (Teknologi Manufaktur). Test spin 9 putaran, ringkasan, monitor, dan CSV memakai urutan baru; baris 1 = Kartika Sari/Mobil 2023, baris 5 = Budi Santoso/Mobil 2023. `nextUnit` pertama = "Fakultas Ekonomi dan Bisnis".
- **Pratinjau admin (data uji draft):** `#urutanTitle` "Urutan Undian A–Z"; subjudul "Pratinjau urutan peserta aktif berdasarkan nama fakultas/Unit Kerja (A–Z); bila Unit Kerja sama, berdasarkan Nama..."; baris 01 Kartika Sari / Fakultas Ekonomi dan Bisnis sampai 09 Joko Susilo / Fakultas Teknologi Manufaktur; subjudul peserta "9 peserta aktif dari 9 ... Urutan undian memakai nama fakultas/Unit Kerja (A–Z)."; 0 error.
- **Test privasi/front:** tidak ada perubahan pada aset front; test yang ada tetap lulus.
- **Audit:** 0 vulnerability; `node --check src/draw.js` lulus.
- **Bukti gambar:** [admin-urutan-fakultas.png](screenshots/admin-urutan-fakultas.png).

### 29.3 antislop Delivery Gate (lingkup: aturan urutan dan teks admin)

Laporan **scoped**; blok di luar edit tidak berubah.

- **R-02 PASS:** copy admin menggunakan "nama fakultas/Unit Kerja (A–Z)"; tanpa em dash baru di JS; teks EJS memakai en dash yang sudah menjadi gaya dokumen.
- **R-03 PASS:** perubahan data/teks admin; tidak ada layout utama baru; panel urutan admin tetap muat (tangkapan layar).
- **R-17 PASS:** urutan, prewinner, hadiah, dan CSV memakai data nyata dari DB; tidak ada data karangan.
- **R-23 PASS:** tanpa aset baru; **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tidak ada warna/kontras baru; **R-26 PASS:** kontrol admin dan undian tetap; **R-27 PASS:** draft, running, finished, reset; urutan dibekukan dan tidak diubah diam-diam.
- **R-32 PASS:** teks admin menjelaskan aturan dan status pembekuan; tidak ada kontrol baru.
- **R-33 PASS:** perubahan di sumber; test/ekspektasi diperbarui; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test, termasuk urutan snapshot, spin 9, CSV, monitor, preview admin; 0 error.
- **R-36, R-38 PASS:** urutan aktual diperiksa di test dan DOM admin; daftar 9 baris dicatat.
- **R-37 PASS:** arah visual admin tidak berubah; hanya urutan data dan penjelasannya.
- **R-39 PASS:** tidak ada gerak baru. **R-40 PASS:** tanpa aset/skrip eksternal; perubahan hanya dua query, teks admin, dan test.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: operator meminta giliran disusun A-Z dari nama fakultas agar urutan panggilan mengikuti Unit Kerja, bukan abjad nama peserta; prewinner dan hadiah tetap dari data.
  - **R-19 PASS:** tidak ada animasi tambahan. **R-04/R-12/R-13 PASS:** tanpa perubahan visual/logo/gaya. **R-06/R-08 PASS:** tipografi dan panah tidak berubah.
- **Liveliness PASS:** tidak relevan untuk perubahan data; **Craftsmanship PASS:** C-1 alasan jelas; C-2 kontrol tetap; C-3 tanpa pengisi; C-4 draft/running/finished diuji; C-5 bukti nyata. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.

**Blok di luar edit:** front end, varian, suara, HADIAH, modal, panel tanpa nama fakultas, allowlist, database.

### 29.4 Deployment

- **Konteks:** saat deploy, acara produksi sedang berjalan pada `drawn 2/9`, `runId 9`, tampilan `roda-lambat`, `nextUnit = "Fakultas Teknik"`; undian terakhir sekitar 16:47 WIB dan tidak ada aktivitas undian selama proses deploy. Restart diperlukan untuk memuat query `startEvent` baru dan teks admin EJS.
- **Deploy ke server 72:** commit kode `e89d54e` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`; `npm ci --omit=dev` (85 paket); `systemctl restart undian-lucky`; service active. Pemeriksaan kode di server: `src/draw.js` baris 293 dan 760 memakai `ORDER BY unit, name`; `views/admin.ejs` memuat teks "nama fakultas/Unit Kerja" (3 kemunculan).
- **State produksi sebelum dan sesudah restart identik:** `running`, `drawn 2/9`, `runId 9`, `variant roda-lambat`, `nextUnit Fakultas Teknik`. Tidak ada hasil yang hilang. Sesi admin di memori berakhir karena restart; login admin berhasil kembali.
- **Verifikasi produksi (admin, tanpa spin nyata):**
  - Subjudul peserta: "9 peserta aktif dari 9 ... Urutan undian memakai nama fakultas/Unit Kerja (A–Z)."
  - Panel urutan: judul "Urutan Undian A–Z"; subjudul "Urutan ini dibekukan sejak acara dimulai dan tidak berubah sampai acara direset. Aturan A–Z berdasarkan nama fakultas/Unit Kerja berlaku untuk acara yang dimulai setelah pembaruan; acara yang sudah berjalan tetap memakai urutan saat dimulai."
  - Daftar urutan yang tampil masih urutan **lama** yang sudah dibekukan untuk acara ini: 01 Agustina Setiawan (Ilmu Sosial dan Ilmu Politik), 02 Anceu Murniati (Sains dan Informatika), 03 Een Taryana (Teknik), 04 Eri Radityawara Hidayat (Psikologi), 05 Fikri Alatas (Farmasi), 06 Iis Inayati (Kedokteran), 07 Mochamad Vrans Romi (Ekonomi dan Bisnis), 08 Rinto Yusriski (Teknologi Manufaktur), 09 Wahyoedho Indrajit (Hukum). Ini sesuai aturan pembekuan; bukan urutan nama fakultas. Aturan baru sudah aktif di kode untuk acara yang dimulai berikutnya.
  - State sesudah verifikasi tetap `running`, `drawn 2/9`, `runId 9`, `variant roda-lambat`, `nextUnit Fakultas Teknik`; 0 error.
- **Aturan baru terverifikasi di data uji:** pratinjau admin draft menampilkan urutan A–Z nama fakultas (Kartika Sari/Ekonomi dan Bisnis sampai Joko Susilo/Teknologi Manufaktur); 35 test lulus termasuk snapshot `startEvent`, spin 9 putaran, ringkasan, monitor, dan CSV dengan urutan baru.
- **Allowlist IP, TLS, database, `.env`, dan `dev.screen.unjani.ac.id` tidak berubah.**
- **Bukti gambar:** [admin-urutan-fakultas.png](screenshots/admin-urutan-fakultas.png) (pratinjau data uji dengan urutan baru), [produksi-admin-urutan.png](screenshots/produksi-admin-urutan.png) (acara berjalan; urutan lama yang dibekukan dan penjelasannya).
- **Tindakan operator:** login ulang admin karena restart. Untuk memakai urutan A–Z nama fakultas pada acara saat ini, klik **Reset Acara** lalu **Mulai Undian**; reset akan menghapus 2 hasil undian yang sudah ada. Saya tidak menjalankan reset otomatis. Jika acara dilanjutkan tanpa reset, urutan lama yang sudah dibekukan tetap dipakai sampai selesai; aturan baru baru berlaku pada acara yang dimulai dari draft.

## 30. Amendemen 2026-12-17: Hapus Plakat Panggung Roda (`roda-plaque`)

Operator meminta `<div class="roda-plaque">…</div>` dihapus dari panggung Roda. Mode antislop tetap **DURING**.

### 30.1 Perubahan

- **Markup dinamis dihapus:** di `public/js/variants/roda.js`, pembuatan `plaque`, `crest` (rosette), `kicker`, `unit`, `rule`, dan `prize` dihapus; `stage.append(...)` kini hanya `canvas, ringOne, ringTwo, ringThree, sparkField, pointer, hub`. Tidak ada lagi `.roda-plaque`, `.roda-plaque-crest`, `.roda-plaque-kicker`, `.roda-plaque-unit`, `.roda-plaque-rule`, atau `.roda-plaque-prize` di DOM, untuk Roda maupun Roda Lambat.
- **Animasi reveal plakat dihapus:** blok `animate(plaque, ...)`, `animate(crest, ...)`, `animate(kicker, ...)`, animasi per kata `unit`, `animate(rule, ...)`, dan `animate(prize, ...)` dihapus. Reveal kini hanya: sinar, pointer pop, hub pop, tiga cincin, dan 26 percikan; setelah itu modal kartu hadiah muncul.
- **Kode pendukung:** `clearPlaque()` dan dua pemanggilnya dihapus; impor `setMaskedWords` dan `rosetteBadge` dihapus. `resultHadiahLabel` tetap dihitung saat antisipasi dan diekspos lewat `resultLabel()` untuk badge HADIAH di modal; parameter `winner` pada `reveal()` dipertahankan untuk kontrak panggung meski tidak lagi dipakai.
- **CSS:** aturan `.roda-plaque*` di `public/variants.css` tidak lagi memiliki elemen dan tidak memengaruhi tampilan; dibiarkan netral agar perubahan fokus pada markup/animasi. Guard **21** (`variants.css`, `_shared.js`).
- **Test:** ditambah asersi `roda.js` tidak memuat `roda-plaque`; 35 test lulus.
- **Dokumentasi:** README (deskripsi Roda, tabel varian, koreografi, motif) dan laporan ini diperbarui; gambar `roda-reveal-tanpa-plakat.png`, `modal-tanpa-plakat.png`, `roda-lambat-tanpa-plakat.png`, `roda-lambat-mobile-tanpa-plakat.png` ditambahkan. Gambar `roda-koreografi.png` lama tetap sebagai arsip.

### 30.2 Verifikasi browser (salinan kerja, data uji)

- **Roda cepat (pratinjau 1920, data uji):**
  - Idle: `plaqueCount = 0`, tidak ada teks "Hasil Undian" di panggung, roda terlihat, tanpa overflow.
  - Saat berputar 1,6 dtk: `plaqueCount = 0`, `plaqueText = false`.
  - Saat reveal (±4 dtk, modal belum terbuka): `plaqueCount = 0`; tangkapan layar `roda-reveal-tanpa-plakat.png` menunjukkan roda berhenti dengan pointer, hub logo, cincin, percikan, dan sinar; status "Penunjuk mengunci hasil…"; tidak ada plakat.
  - Modal terbuka: `plaqueCount = 0`; modal menampilkan HADIAH 02, Mobil Contoh, Fakultas Contoh; roda tetap terlihat di belakang; 0 error.
  - Setelah modal ditutup: `plaqueCount = 0`, roda tetap di posisi akhir, tanpa overflow.
- **Roda Lambat 1920 (pratinjau, 1,7 dtk):** `plaqueCount = 0`, `plaqueText = false`, roda terlihat, tanpa overflow.
- **Mobile 390 (Roda Lambat, 1,6 dtk):** `plaqueCount = 0`, tanpa overflow.
- **Guard 21:** sentinel 20 disuntikkan; reload otomatis; versi 21; satu panggung; 0 plakat.
- **Test:** 35/35 lulus (termasuk larangan `roda-plaque` di `roda.js`); audit 0 vulnerability; seluruh file JS lulus `node --check`.
- **Bukti visual:** `roda-reveal-tanpa-plakat.png`, `modal-tanpa-plakat.png`, `roda-lambat-tanpa-plakat.png`, `roda-lambat-mobile-tanpa-plakat.png`.

### 30.3 antislop Delivery Gate (lingkup: penghapusan plakat Roda)

Laporan **scoped**; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada copy baru; satu blok teks panggung dihapus; HADIAH tetap di modal.
- **R-03 PASS:** 1920 dan 390 diuji; panggung Roda tetap dalam ruang aman; tanpa overflow; panel tidak berubah.
- **R-17 PASS:** tidak ada data baru; HADIAH/modal tetap dari data nyata; pengukuran DOM 0 plakat.
- **R-23 PASS:** tidak ada aset baru; rosette/plakat tidak lagi dirender di Roda; logo hub dan jarum tetap.
- **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tidak ada warna baru; modal tetap kontras; panggung tidak kehilangan informasi karena hasil ada di modal.
- **R-26 PASS:** tombol Putar, Suara, Lanjut/Tutup, Escape tetap; modal tetap muncul setelah reveal; tidak ada kontrol hilang.
- **R-27 PASS:** idle, berputar, reveal, modal, setelah tutup, Roda Lambat, mobile, reduced motion; 0 plakat di semua state; `resultLabel` tetap.
- **R-32 PASS:** plakat bukan elemen fokus; modal tetap `aria-labelledby`/`aria-describedby`; urutan baca tidak berubah; tidak ada trap fokus.
- **R-33 PASS:** perubahan di sumber; kode plakat dan impor yang tidak terpakai dihapus; test dan addendum diperbarui; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test; Roda cepat roda penuh reveal → modal, Roda Lambat, mobile, guard 21; 0 error.
- **R-36, R-38 PASS:** jumlah `.roda-plaque` diukur 0 di setiap fase; tangkapan layar diperiksa.
- **R-37 PASS:** arah visual tetap; panggung Roda kini berakhir di roda yang berhenti, lalu modal hadiah menjadi satu-satunya kartu hasil.
- **R-39 PASS:** tidak ada gerak baru; Jeda tetap dihapus sesuai permintaan bagian 25; reduced motion tetap.
- **R-40 PASS:** tanpa aset/skrip eksternal; animasi lebih sedikit (enam blok animasi plakat dihapus).
- **Purpose-Gate / R-31 PASS:** alasan satu baris: operator tidak ingin plakat tambahan di panggung Roda, jadi plakat dan animasinya dihapus; hasil tetap jelas di modal kartu hadiah.
  - **R-19 PASS:** tidak ada gerak tambahan; justru animasi berkurang. **R-04 PASS:** rosette plakat hilang; logo UNJANI di hub dan jarum tetap. **R-12/R-13 PASS:** tidak ada gaya baru. **R-06/R-08 PASS:** tipografi dan panah tidak berubah.
- **Liveliness PASS:** panggung lebih bersih; fokus pada roda, jarum, sinar, lalu modal; tidak ada elemen pengisi pengganti plakat.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 kontrol berfungsi; C-3 tidak ada markup/animasi plakat tersisa; C-4 state/lebar/reduced diuji; C-5 bukti terukur. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tidak ada teks proses baru; mobile tanpa overflow; `reveal(winner)` tetap kompatibel; HADIAH dan modal tidak berubah.

**Blok di luar edit:** modal hasil, HADIAH, pusat roda dan kepala jarum, panel, urutan, fanfare, suara, backend, data, allowlist.

## 31. Amendemen 2026-12-17: Hapus Tulisan "Roda Undian Lambat" di Rail Panggung

Operator meminta tulisan "Roda Undian Lambat" dihapus. Teks yang terlihat di panggung adalah judul rail kiri "RODA UNDIAN LAMBAT"; teks itu yang dihapus. Mode antislop tetap **DURING**.

### 31.1 Perubahan

- **`roda.js`:** `railTitle` kini hanya dibuat untuk Roda cepat (`'Roda Undian'`); untuk varian lambat `railTitle = null`, rail mendapat kelas `roda-rail--meta-only`, dan hanya `railMeta` ("Sisa n hadiah") yang di-append. Tidak ada elemen `.roda-rail-title` di Roda Lambat.
- **`variants.css`:** tambah `.roda-rail--meta-only { justify-content: flex-end; }` agar "SISA n HADIAH" tetap di kanan saat judul tidak ada. Guard **22**; `_shared.js` 22.
- **Yang tidak berubah:** Roda cepat tetap menampilkan "RODA UNDIAN" di kiri; nama varian "Roda Undian Lambat" tetap ada di admin, opsi varian, dan judul tab browser (diperlukan untuk memilih varian); yang dihapus hanya teks di panggung. Panggung lain, modal, HADIAH, jarum, fanfare, panel, urutan, backend tidak berubah.
- **Test:** asersi `roda.js` tidak memuat string `'Roda Undian Lambat'`; 35 test lulus.
- **Dokumentasi:** README (tabel, koreografi Roda Lambat, desain) dan laporan ini; gambar `roda-rail-tanpa-judul.png`, `roda-lambat-spinning.png`, `roda-lambat-mobile-spinning.png`, `roda-lambat-tanpa-plakat.png`, `roda-lambat-mobile-tanpa-plakat.png`, `12-varian.png`, `halaman-utama-desktop.png` diperbarui.

### 31.2 Verifikasi browser (salinan kerja, data uji)

- **Roda Lambat 1920 idle:** `.roda-rail-title` = **0**; `railText = "SISA 9 HADIAH"`; `stageHasLambatText = false`; `metaRightAligned = true`; kelas rail `roda-rail roda-rail--meta-only`; tanpa overflow.
- **Roda Lambat 1920 saat berputar:** 0 judul; rail tetap "SISA 9 HADIAH" di kanan; tidak ada teks "Roda Undian Lambat" di `.vm-roda`; tanpa overflow.
- **Roda Lambat mobile 390 saat berputar:** 0 judul; "SISA 9 HADIAH" tetap rata kanan; tidak ada teks di panggung; tanpa overflow.
- **Roda cepat 1920:** `.roda-rail-title` = 1, teks "Roda Undian"; rail "RODA UNDIAN SISA 9 HADIAH"; meta tetap rata kanan; tidak berubah.
- **Judul tab:** `Undian Kendaraan Dinas UNJANI - Roda Undian Lambat` (dipertahankan; bukan elemen panggung).
- **Guard 22:** sentinel 21 disuntikkan; reload otomatis; versi 22; satu panggung; 0 judul rail di Roda Lambat.
- **Error:** 0 page error dan 0 console error.
- **Test:** 35/35 lulus; seluruh file JS lulus `node --check`.
- **Bukti gambar:** [roda-rail-tanpa-judul.png](screenshots/roda-rail-tanpa-judul.png), [roda-lambat-spinning.png](screenshots/roda-lambat-spinning.png), [roda-lambat-mobile-spinning.png](screenshots/roda-lambat-mobile-spinning.png).

### 31.3 antislop Delivery Gate (lingkup: judul rail Roda Lambat)

Laporan **scoped**; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada copy baru di UI; satu judul dihapus; "SISA n HADIAH" tetap jelas.
- **R-03 PASS:** 1920 dan 390 diuji; meta tetap rata kanan; tanpa overflow; panel/tombol tidak berubah.
- **R-17 PASS:** teks "Sisa n hadiah" tetap dari state nyata; tidak ada data karangan.
- **R-23 PASS:** tanpa aset baru. **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** tidak ada warna/kontras baru; meta hijau gelap tetap di latar terang.
- **R-26 PASS:** Putar, Suara, modal, Lanjut/Tutup, Escape, Jeda tetap sesuai keadaan sebelumnya.
- **R-27 PASS:** Roda Lambat idle/berputar/mobile; Roda cepat; reduced motion; tidak ada judul di semua state Roda Lambat.
- **R-32 PASS:** tidak ada elemen fokus baru; meta bukan kontrol; pengumuman status tetap.
- **R-33 PASS:** perubahan di sumber; test dan addendum; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test; Roda Lambat 1920/390; Roda cepat; guard 22; 0 error.
- **R-36, R-38 PASS:** jumlah elemen, teks rail, dan perataan kanan diukur; tangkapan layar diperiksa.
- **R-37 PASS:** arah visual tetap; rail Roda Lambat lebih ringkas dengan hanya "Sisa n hadiah" di kanan; Roda cepat tidak berubah.
- **R-39 PASS:** tidak ada gerak baru; Jeda/reduced motion tidak berubah.
- **R-40 PASS:** tanpa aset/skrip eksternal; hanya percabangan teks dan satu aturan CSS.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: operator tidak ingin label "Roda Undian Lambat" muncul di panggung, jadi judul rail dihapus untuk varian lambat; "Sisa n hadiah" dipertahankan sebagai informasi nyata.
  - **R-19 PASS:** tidak ada gerak tambahan. **R-04 PASS:** logo hub/jarum tetap. **R-12/R-13 PASS:** tidak ada gaya baru. **R-06/R-08 PASS:** tipografi dan panah tidak berubah.
- **Liveliness PASS:** rail lebih tenang; tidak ada elemen pengisi pengganti; fokus pada roda dan sisa hadiah.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 kontrol berfungsi; C-3 tidak ada judul tersisa untuk Roda Lambat; C-4 cepat/lambat/desktop/mobile/reduced diuji; C-5 bukti terukur. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tanpa emoji; copy Indonesia; mobile tanpa overflow; nama varian tetap di admin/tab untuk operasional.

**Blok di luar edit:** Roda cepat, panel, modal, HADIAH, jarum, plakat yang sudah dihapus tetap tidak ada, fanfare, suara, backend, data, allowlist.

## 32. Amendemen 2026-12-17: Kembalikan Nama Unit Kerja Giliran Berikutnya di Panel (`roundFaculty`)

Operator meminta baris `<p class="round-faculty" id="roundFaculty">Fakultas Teknik</p>` yang pernah dihapus di amendemen 28 dikembalikan. Mode antislop tetap **DURING**.

### 32.1 Perubahan

- **HTML:** `<p class="round-faculty" id="roundFaculty" hidden></p>` dikembalikan ke panel setelah baris nomor undian + tombol suara, sebelum titik progres.
- **Front:** `const roundFaculty = byId('roundFaculty')` dikembalikan; `setRoundLine(round)` kembali menjadi `setRoundLine(round, unit)` yang mengisi teks, mengatur `hidden`, dan mengosongkan bila tidak ada; `renderProgress()` kembali membaca `nextUnit = status === 'running' && state.nextUnit ? state.nextUnit : ''` dan meneruskannya.
- **CSS:** aturan `.round-faculty` dikembalikan (Sora/display, bold 700, `clamp(1.08rem, 1.45vw, 1.34rem)`, `text-wrap: balance`, `overflow-wrap: anywhere`) setelah `#totalRounds`.
- **Guard:** `--choreo-version: 23`; `_shared.js` 23.
- **Test:** asersi HTML diganti dari larangan menjadi `assert.match(html, /id="roundFaculty"/)`; 35 test lulus.
- **Dokumentasi:** README mengembalikan penjelasan panel berisi nama Unit Kerja giliran berikutnya dan `nextUnit` di panel; gambar `panel-dengan-fakultas.png`, `halaman-utama-desktop.png`, `roda-lambat-spinning.png`, `roda-lambat-mobile-spinning.png`, `12-varian.png` (ubin Roda Lambat) diperbarui; `panel-tanpa-fakultas.png` tetap sebagai arsip.
- **Tidak berubah:** aturan urutan fakultas, formula HADIAH, modal (termasuk nama fakultas kecil di bawah hadiah), jarum, panggung tanpa plakat, rail Roda Lambat tanpa judul, fanfare, suara, backend, data acara.

### 32.2 Verifikasi browser (salinan kerja, data uji)

- **API:** `nextUnit = "Fakultas Ekonomi dan Bisnis"` (data uji dengan urutan fakultas baru; peserta pertama).
- **Roda Lambat 1920 idle:** `#roundFaculty` = **1**, `hidden = false`, `display = block`, teks **"Fakultas Ekonomi dan Bisnis"**, font 21,44 px weight 700; teks panel: "Undian ke-1 dari 9 Suara aktif Fakultas Ekonomi dan Bisnis Tekan Putar untuk memutar roda lambat. Putar SISA HADIAH 9"; tinggi panel **455 px** (kembali seperti sebelum dihapus, 424 px saat tanpa nama); tanpa overflow.
- **Roda Lambat 1920 saat berputar:** nama tetap tampil (sama dengan perilaku sebelum amendemen 28); 1 elemen; tanpa overflow; tinggi panel 455 px.
- **Mobile 390 saat berputar:** 1 elemen, teks "Fakultas Ekonomi dan Bisnis", font 17,28 px weight 700; tinggi panel **338 px**; tanpa overflow.
- **Dua belas varian (pratinjau reduced 1920):** semuanya `count = 1`, `hidden = false`, `hasFaculty = true`, teks "Fakultas Contoh", tanpa overflow.
- **Modal Kartu:** `#resultFaculty` tetap ada dan terpisah; nama fakultas di modal tidak berubah.
- **Guard 23:** sentinel 22 disuntikkan; reload otomatis; versi 23; satu panggung; 1 elemen `#roundFaculty`.
- **Error:** 0 page error dan 0 console error.
- **Test:** 35/35 lulus; seluruh file JS lulus `node --check`.
- **Bukti gambar:** [panel-dengan-fakultas.png](screenshots/panel-dengan-fakultas.png), [roda-lambat-spinning.png](screenshots/roda-lambat-spinning.png), [roda-lambat-mobile-spinning.png](screenshots/roda-lambat-mobile-spinning.png).

### 32.3 antislop Delivery Gate (lingkup: pengembalian nama giliran di panel)

Laporan **scoped**; blok di luar edit tidak berubah.

- **R-02 PASS:** tidak ada copy baru; baris nama memakai data `nextUnit`; "Undian ke-N dari 9" tetap jelas.
- **R-03 PASS:** 1920 dan 390 diuji; panel 455 px / 338 px; nama panjang "Fakultas Ekonomi dan Bisnis" muat; tanpa overflow; tombol dan status tetap.
- **R-17 PASS:** nama berasal dari `nextUnit` nyata di API, bukan teks karangan.
- **R-23 PASS:** tanpa aset baru. **R-24 PASS:** navigasi tidak berubah.
- **R-25 PASS:** warna teks `--text` di latar terang; tidak ada warna/kontras baru.
- **R-26 PASS:** Putar, Suara, modal, Lanjut/Tutup, Escape tetap; tidak ada kontrol yang ditambah/dihapus selain teks.
- **R-27 PASS:** idle, berputar, selesai, pratinjau, reduced motion; nama tampil saat running; hidden saat tidak ada `nextUnit` (mis. selesai); semua varian diuji.
- **R-32 PASS:** nama adalah teks biasa, bukan kontrol; tidak ada fokus baru; modal tetap memakai `aria-describedby` dan `#resultFaculty` terpisah.
- **R-33 PASS:** perubahan di sumber; test, README, addendum diperbarui; salinan kerja dibersihkan.
- **R-35 PASS:** 35 test; Roda Lambat 1920/390; 12 varian; guard 23; 0 error.
- **R-36, R-38 PASS:** jumlah elemen, teks, ukuran font, tinggi panel, dan overflow diukur; tangkapan layar diperiksa.
- **R-37 PASS:** tampilan kembali seperti sebelum amendemen 28: nomor undian, nama fakultas giliran berikutnya, progres, tombol, sisa hadiah; rail Roda Lambat tetap tanpa judul dan panggung tetap tanpa plakat.
- **R-39 PASS:** tidak ada gerak baru; Jeda/reduced motion tidak berubah.
- **R-40 PASS:** tanpa aset/skrip eksternal; hanya pemulihan elemen, tiga baris logika, dan satu blok CSS.
- **Purpose-Gate / R-31 PASS:** alasan satu baris: operator membutuhkan nama fakultas giliran berikutnya kembali di panel agar panggilan peserta jelas, jadi elemen, render `nextUnit`, dan gayanya dipulihkan tanpa mengubah data atau alur undian.
  - **R-19 PASS:** tidak ada gerak tambahan. **R-04 PASS:** logo hub/jarum tetap. **R-12/R-13 PASS:** tidak ada gaya baru. **R-06 PASS:** tipografi panel sama seperti semula. **R-08 PASS:** panah tidak berubah.
- **Liveliness PASS:** panel kembali menampilkan informasi panggilan yang nyata; tidak ada elemen pengisi baru.
- **Craftsmanship PASS:** C-1 alasan jelas; C-2 kontrol berfungsi; C-3 tidak ada sisa kode mati `roundFaculty`; C-4 seluruh varian/lebar/state diuji; C-5 bukti terukur. R-05, R-11, R-15, R-16, R-20, R-21, R-29, R-30 tidak berubah.
- **UI/Human/Layoutmobile/Copywriting/Code checklist PASS:** tanpa emoji; copy Indonesia; mobile tanpa overflow; `nextUnit` yang sudah ada di API dipakai kembali; tidak ada perubahan backend.

**Blok di luar edit:** urutan fakultas, modal, HADIAH, jarum, panggung tanpa plakat, rail tanpa judul, fanfare, suara, backend, data, allowlist.

### 32.4 Deployment

- **Konteks:** saat deploy, acara produksi berjalan pada `drawn 1/9`, `runId 11`, tampilan `roda-lambat`, `nextUnit = "Fakultas Farmasi"`. Perubahan hanya aset statis (HTML, front JS, CSS guard, test, dokumen); deploy **tanpa restart** dan tanpa `npm ci`; service tetap active, sesi admin tidak terganggu.
- **Deploy ke server 72:** commit kode `1bb0874` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`. Pemeriksaan: `public/index.html` memuat `id="roundFaculty"`; `public/js/front.js` memuat `roundFaculty`; `public/variants.css` memuat guard 23.
- **Verifikasi produksi tanpa spin nyata:**
  - Halaman nyata 1920: "Undian ke-2 dari 9"; **`#roundFaculty` = 1**, tidak hidden, teks **"Fakultas Farmasi"**; teks panel "Undian ke-2 dari 9 Suara aktif Fakultas Farmasi Tekan Putar untuk memutar roda lambat. Putar SISA HADIAH 8"; tinggi panel **455 px**; tanpa overflow.
  - Mobile 390: 1 elemen, teks "Fakultas Farmasi"; tinggi panel **338 px**; tanpa overflow.
  - `#resultFaculty` di modal tetap ada; 0 page/console error.
- **State produksi sebelum dan sesudah verifikasi identik:** `running`, `drawn 1/9`, `runId 11`, `variant roda-lambat`, `nextUnit Fakultas Farmasi`. Tidak ada spin nyata yang dijalankan.
- **Allowlist IP, TLS, database, `.env`, `dev.screen.unjani.ac.id`, dan service tidak berubah.**
- **Bukti gambar produksi:** [produksi-panel-fakultas-kembali.png](screenshots/produksi-panel-fakultas-kembali.png). Bukti data uji: [panel-dengan-fakultas.png](screenshots/panel-dengan-fakultas.png), [roda-lambat-spinning.png](screenshots/roda-lambat-spinning.png), [roda-lambat-mobile-spinning.png](screenshots/roda-lambat-mobile-spinning.png).
- **Tindakan operator:** muat ulang tab layar depan sekali agar guard 23 dan nama fakultas giliran berikutnya kembali termuat. Acara tetap berjalan dari undian ke-2 (Fakultas Farmasi); tidak perlu login ulang admin.

### 31.4 Deployment

- **Konteks:** saat deploy, acara produksi sedang berjalan pada `drawn 1/9`, `runId 11`, tampilan `roda-lambat`, `nextUnit = "Fakultas Farmasi"`. Perubahan hanya aset statis (JS Roda, CSS guard, test, dokumen); deploy dilakukan **tanpa restart** dan tanpa `npm ci`; service tetap active, sesi admin tidak terganggu, acara tetap berjalan.
- **Deploy ke server 72:** commit kode `19e2c24` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`. Pemeriksaan: `public/js/variants/roda.js` tidak memuat string `Roda Undian Lambat` (0); memuat `roda-rail--meta-only` (1); `public/variants.css` memuat kelas yang sama dan guard 22.
- **Verifikasi produksi tanpa spin nyata:**
  - Halaman nyata yang berjalan (Roda Lambat): judul `.roda-rail-title` = **0**; rail hanya "SISA 8 HADIAH" rata kanan; tidak ada teks "Roda Undian Lambat" di panggung; "Undian ke-2 dari 9"; tanpa overflow; 0 error.
  - Pratinjau Roda Lambat berputar 1920: 0 judul; rail "SISA 9 HADIAH" rata kanan; tanpa overflow.
  - Mobile 390: 0 judul; "SISA 9 HADIAH" rata kanan; tanpa overflow.
  - Roda cepat: `.roda-rail-title` = 1 dengan teks "Roda Undian"; rail "RODA UNDIAN SISA 9 HADIAH"; tidak berubah.
- **State produksi sebelum dan sesudah verifikasi identik:** `running`, `drawn 1/9`, `runId 11`, `variant roda-lambat`, `nextUnit Fakultas Farmasi`. Tidak ada spin nyata yang dijalankan.
- **Allowlist IP, TLS, database, `.env`, `dev.screen.unjani.ac.id`, dan service tidak berubah.**
- **Bukti gambar produksi:** [produksi-roda-rail-bersih.png](screenshots/produksi-roda-rail-bersih.png), [produksi-roda-rail-berputar.png](screenshots/produksi-roda-rail-berputar.png). Bukti data uji: [roda-rail-tanpa-judul.png](screenshots/roda-rail-tanpa-judul.png), [roda-lambat-mobile-spinning.png](screenshots/roda-lambat-mobile-spinning.png).
- **Tindakan operator:** muat ulang tab layar depan sekali agar guard 22 dan rail Roda Lambat tanpa judul termuat. Acara tetap berjalan dari undian ke-2 (Fakultas Farmasi); tidak perlu login ulang admin.

### 30.4 Deployment

- **Konteks:** saat deploy, acara produksi sedang berjalan pada `drawn 1/9`, `runId 11`, tampilan `roda-lambat`, `nextUnit = "Fakultas Farmasi"`. Perubahan hanya aset statis (JS Roda, CSS guard, test, dokumen); deploy dilakukan **tanpa restart** dan tanpa `npm ci`; service tetap active, sesi admin tidak terganggu, acara tetap berjalan.
- **Deploy ke server 72:** commit kode `41a928f` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`. Pemeriksaan: `public/js/variants/roda.js` tidak memuat `roda-plaque` (0); `public/variants.css` memuat guard 21; `/js/variants/roda.js` 200 (33.293 byte).
- **Verifikasi produksi tanpa spin nyata:**
  - Halaman nyata yang berjalan: "Undian ke-2 dari 9", status "Tekan Putar untuk memutar roda lambat."; `plaqueCount = 0`; tidak ada teks "Hasil Undian" di panggung; roda terlihat; tanpa overflow.
  - Pratinjau Roda cepat: saat berputar 1,7 dtk, saat reveal (±4,1 dtk), dan saat modal terbuka: **`plaqueCount = 0`** di semua fase; `plaqueText = false`; modal HADIAH 02 / Mobil Contoh / Fakultas Contoh; roda tetap terlihat di belakang; tanpa overflow.
  - Mobile 390 (Roda Lambat, berputar): `plaqueCount = 0`, tanpa overflow.
  - 0 page/console error.
- **State produksi sebelum dan sesudah verifikasi identik:** `running`, `drawn 1/9`, `runId 11`, `variant roda-lambat`, `nextUnit Fakultas Farmasi`. Tidak ada spin nyata yang dijalankan.
- **Allowlist IP, TLS, database, `.env`, `dev.screen.unjani.ac.id`, dan service tidak berubah.**
- **Bukti gambar produksi:** [produksi-reveal-tanpa-plakat.png](screenshots/produksi-reveal-tanpa-plakat.png), [produksi-modal-tanpa-plakat.png](screenshots/produksi-modal-tanpa-plakat.png). Bukti data uji: [roda-reveal-tanpa-plakat.png](screenshots/roda-reveal-tanpa-plakat.png), [modal-tanpa-plakat.png](screenshots/modal-tanpa-plakat.png), [roda-lambat-tanpa-plakat.png](screenshots/roda-lambat-tanpa-plakat.png), [roda-lambat-mobile-tanpa-plakat.png](screenshots/roda-lambat-mobile-tanpa-plakat.png).
- **Tindakan operator:** muat ulang tab layar depan sekali agar guard 21 dan panggung Roda tanpa plakat termuat. Acara tetap berjalan dari undian ke-2 (giliran Fakultas Farmasi; nama giliran tidak ditampilkan di panel); tidak perlu login ulang admin.

### 28.4 Deployment

- **Konteks:** saat deploy, acara produksi sedang berjalan dan sudah mencapai `drawn 2/9`, `runId 9`, tampilan `roda-lambat`, `nextUnit = "Fakultas Teknik"` (tepat nama yang dikeluhkan operator). Perubahan hanya aset statis (HTML, front JS, CSS, guard); deploy dilakukan **tanpa restart** dan tanpa `npm ci`; service tetap active, sesi admin tidak terganggu, dan acara tetap berjalan.
- **Deploy ke server 72:** commit kode `e504250` di-push ke GitHub lalu di-pull ke `/www/wwwroot/lucky.unjani.ac.id`. Pemeriksaan statis: `public/index.html`, `public/js/front.js`, dan `public/style.css` tidak lagi memuat `roundFaculty`/`round-faculty`; `public/variants.css` memuat guard 20; `/index.html` 200 (6.271 byte), `/js/front.js` 200.
- **Verifikasi produksi tanpa spin nyata:**
  - Halaman nyata yang sedang berjalan: "Undian ke-3 dari 9 Suara aktif Tekan Putar untuk memutar roda lambat. Putar SISA HADIAH 7"; `#roundFaculty`/`.round-faculty` = **0**; tidak ada kata "Fakultas" di panel; tinggi panel 424 px; tanpa overflow; `#resultFaculty` di modal tetap ada. Nama "Fakultas Teknik" tidak lagi tampil di layar depan.
  - Pratinjau Roda Lambat idle dan berputar: 0 elemen; teks panel "Undian ke-1 dari 9 Suara aktif Putar SISA HADIAH 9"; tinggi 424 px; tanpa overflow.
  - Mobile 390 saat berputar: 0 elemen; tinggi panel 311 px; tanpa overflow.
  - 0 page/console error.
- **State produksi sebelum dan sesudah verifikasi identik:** `running`, `drawn 2/9`, `runId 9`, `variant roda-lambat`, `nextUnit Fakultas Teknik` (API tetap mengirim; hanya tidak ditampilkan). Tidak ada spin nyata yang dijalankan.
- **Allowlist IP, TLS, database, `.env`, `dev.screen.unjani.ac.id`, dan service tidak berubah.**
- **Bukti gambar produksi:** [produksi-panel-bersih.png](screenshots/produksi-panel-bersih.png), [produksi-roda-tanpa-fakultas.png](screenshots/produksi-roda-tanpa-fakultas.png), [produksi-roda-mobile-tanpa-fakultas.png](screenshots/produksi-roda-mobile-tanpa-fakultas.png). Bukti data uji: [panel-tanpa-fakultas.png](screenshots/panel-tanpa-fakultas.png), [12-varian.png](screenshots/12-varian.png).
- **Tindakan operator:** muat ulang tab layar depan sekali agar guard 20 dan panel tanpa nama fakultas termuat. Acara tetap berjalan dari undian ke-3 (Fakultas Teknik); tidak perlu login ulang admin.
