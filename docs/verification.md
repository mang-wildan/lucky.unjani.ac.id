# Laporan Verifikasi — Undian Fakultas UNJANI

- Tanggal: 2026-12-16
- Lingkungan: Windows, Node.js `v25.8.1`, npm `11.21.0`, MariaDB `10.4.32` (XAMPP), Chromium headless via `playwright-cli` (`HeadlessChrome/159`)
- Amendemen yang diverifikasi: **11 varian panggung undian** (termasuk **11 Roda Undian**), **pilihan tampilan di panel admin** yang tersimpan di server, **mode pratinjau aman**, **lapisan UI/motion baru** (boot screen, ornamen orbit SVG, ikon varian SVG, transisi antarvarian, modal bertahap, motion ambien, reduced motion), lalu **koreografi baru untuk Amplop Bersegel, Kartu Terpilih, dan Tipografi Kinetik** beserta motif SVG segel dan punggung kartu
- Aplikasi utama: satu proses Express di `127.0.0.1:3000`, database pengembangan `unjani_undian`
- Verifikasi varian memakai database tes terpisah `unjani_undian_test` dan server sementara di `127.0.0.1:3001` (amendemen 11 varian) serta salinan kerja di `127.0.0.1:3005` (amendemen koreografi); database pengembangan tidak direset dan tidak di-spin oleh verifikasi.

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
- Saat pemeriksaan akhir, event pengembangan sedang berjalan: `status = running`, `runId = 5`, `drawn = 3/9`, `display_variant = 'roda'`. Data operator (peserta, prewinner, akun admin, hasil yang sudah ada) dipertahankan.
- Server live `http://127.0.0.1:3000` **tidak di-restart** karena event operator sedang berjalan. Aset statis baru (JS varian, CSS, motif SVG, gambar dokumentasi) disalin ke folder live; halaman yang dimuat ulang akan memakai koreografi baru. Sesi admin operator tetap hidup.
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
- **Kartu Terpilih** (`kartu.js`): 2,7 detik antisipasi dengan lima fase (tutup dek, belah dua paket, riffle menyilang, kumpul, buka kipas), kartu utama mengecil dan terangkat agar paket terlihat, lalu sheen. Reveal 1,5 detik: kartu berputar 3D dengan tumble `rotateY` 102° → 198° → 177° → 180° plus `rotateZ`/`rotateX`, cincin dan percikan, lalu crest, kicker, nama Unit Kerja per kata, garis emas, hadiah, footer, dan sheen. Punggung kartu memakai ornamen `kartu-back.svg`.
- **Tipografi Kinetik** (`tipografi.js`): poster tiga kata UNDIAN, FAKULTAS, MOBIL dengan cincin teks dan ticker. Antisipasi 2,6 detik: 18 huruf menyebar, menyilang, dan kembali dalam gelombang bertahap; cincin berputar; ticker melintas. Reveal 1,5 detik: tiga kata keluar ke arah berbeda, ticker melintas balik, cincin berputar, lalu hasil tersusun: crest, kicker, nama Unit Kerja per kata (mask), garis emas, dan hadiah.
- **Aset:** `public/img/motifs/seal-rosette.svg` (96×96, 5,9 KB) dan `public/img/motifs/kartu-back.svg` (320×470, 13,2 KB), keduanya SVG lokal tanpa `<text>`, font, script, atau referensi eksternal.

### 8.3 Verifikasi browser

- **Alur nyata (DB tes, server 3005):** tiga undian nyata pada event tes `running`: Amplop Bersegel (`Undian ke-1`, Fakultas Kedokteran / Mobil 2023, 4,95 detik), Kartu Terpilih (`Undian ke-2`, Fakultas Kedokteran Gigi / Mobil 2026, 4,92 detik), Tipografi Kinetik (`Undian ke-3`, Fakultas Ilmu Sosial dan Ilmu Politik / Mobil 2026, 4,40 detik). Semua: modal benar, fokus di `#resultContinue`, fokus kembali ke `#spinButton` setelah **Lanjut**, state `drawn` 1 → 2 → 3, sisa hadiah 8 → 7 → 6, **0 error JavaScript**, tanpa overflow horizontal. Bukti: [storyboard](screenshots/koreografi-tiga-varian.png), [Amplop](screenshots/amplop-bersegel.png), [Kartu](screenshots/kartu-terpilih.png), [Tipografi](screenshots/tipografi-kinetik.png).
- **Teks panjang:** `Fakultas Ilmu Sosial dan Ilmu Politik` diuji di ketiga panggung pada 1920×1080 dan 390×844. Nama dan hadiah muat di amplop (2 baris), kartu (3 baris), dan tipografi (2 baris); `scrollWidth = 390` pada mobile, tanpa overflow halaman.
- **Reduced motion:** pada ketiga varian, modal muncul 252–498 ms setelah klik, animasi berjalan 0, keadaan akhir benar (amplop terbuka, kartu terbalik, tipografi menampilkan hasil), fokus modal benar, **0 error**.
- **Preview:** fase aksi ketiga varian direkam dalam slow motion (CDP playback 0,25×) dan frame jeda untuk memeriksa urutan; tidak ada error. 11 varian mode normal dimuat ulang di 1920×1080; semuanya `overflowX = false`. Contact sheet diperbarui: [11-varian.png](screenshots/11-varian.png).
- **Admin:** 11 kartu dengan ikon termuat, deskripsi baru untuk tiga varian tampil di server tes, tata letak `#tampilan` tidak berubah; tangkapan diperbarui: [admin-tampilan.png](screenshots/admin-tampilan.png).
- **Guard halaman lama:** dengan penanda `--choreo-version` dipaksa kembali ke versi lama, pemanggilan modul baru memicu reload otomatis; setelah reload halaman memuat CSS baru (`--choreo-version: 2`) dan panggung `vm-amplop` tampil normal. Ini mencegah mode campuran CSS lama + JS baru pada tab operator yang sudah terbuka.
- **Test:** `npm test` 35/35 lulus di salinan kerja dan diulang di tree live setelah deploy; `npm audit --omit=dev` 0 vulnerability; `node --check` seluruh file JS lulus.

### 8.4 Catatan deployment

- Perubahan hanya pada aset front, CSS, modul varian, test, dan dokumentasi. **Backend dan skema database tidak berubah**, jadi server live tidak perlu di-restart.
- Server live `http://127.0.0.1:3000` sengaja tidak di-restart saat event operator sedang berjalan; file statis baru langsung tersaji untuk halaman yang dimuat ulang. Deskripsi kartu admin untuk tiga varian berasal dari modul yang di-cache server, jadi teks deskripsi barunya akan tampil setelah server di-restart berikutnya; animasi barunya sudah aktif tanpa restart.
- Tab layar depan yang sudah terbuka sebelum deploy tidak perlu di-refresh paksa: saat operator memilih salah satu dari tiga varian baru, guard `--choreo-version` memuat ulang halaman sekali agar CSS dan JS baru sinkron. Tab yang tetap di varian lama (mis. Roda Undian) tidak terpengaruh.
- Database pengembangan tidak disentuh oleh verifikasi ini; semua undian uji dilakukan di `unjani_undian_test`.
