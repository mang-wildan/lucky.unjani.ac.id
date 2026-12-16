# Laporan Verifikasi — Undian Fakultas UNJANI

- Tanggal: 2026-12-16
- Lingkungan: Windows, Node.js `v25.8.1`, npm `11.21.0`, MariaDB `10.4.32` (XAMPP), Chromium headless via `playwright-cli` (`HeadlessChrome/159`)
- Amendemen yang diverifikasi: **11 varian panggung undian** (termasuk **11 Roda Undian**), **pilihan tampilan di panel admin** yang tersimpan di server, **mode pratinjau aman**, serta **lapisan UI/motion baru** (boot screen, ornamen orbit SVG, ikon varian SVG, transisi antarvarian, modal bertahap, motion ambien, reduced motion)
- Aplikasi utama: satu proses Express di `127.0.0.1:3000`, database pengembangan `unjani_undian`
- Verifikasi varian memakai database tes terpisah `unjani_undian_test` dan server sementara di `127.0.0.1:3001`; database pengembangan tidak direset dan tidak di-spin oleh verifikasi.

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
- Test aset front membaca `index.html`, `style.css`, `variants.css`, `js/front.js`, `js/confetti.js`, dan **seluruh 13 modul** di `public/js/variants/` (11 varian + metadata + helper), serta memastikan 11 ikon varian, `stage-orbit.svg`, font self-hosted, dan logo tersaji.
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

- Database pengembangan `unjani_undian` **tidak direset dan tidak di-spin**; migrasi 002 hanya menambah kolom. Data operator (peserta, prewinner, akun admin, hasil 9 undian) dipertahankan.
- Event pengembangan berstatus `finished`, `runId = 3`, `drawn = 9/9`, `display_variant = 'bola'`; halaman live di `http://127.0.0.1:3000/` menampilkan ringkasan 9 pemenang. Server pengembangan sudah dijalankan ulang dengan kode baru.
- Server sementara port `3001` sudah dihentikan setelah verifikasi; database tes `unjani_undian_test` tetap terpisah. Fixture, skrip browser sementara, dan berkas pratinjau di `tmp/` sudah dibersihkan sebelum commit.
- Restart server pengembangan membuat sesi admin lama berakhir; operator perlu login ulang. Hasil acara tidak terpengaruh.

## 7. Bukti Visual

- [Pratinjau 11 varian](screenshots/11-varian.png)
- [Panel Tampilan Layar Depan di admin](screenshots/admin-tampilan.png)
- [Lembar aset ikon SVG dan ornamen orbit](screenshots/ikon-varian.png)
- [Modal hasil desktop](screenshots/modal-hasil-desktop.png)
- [Modal hasil mobile](screenshots/modal-hasil-mobile.png)
- [Ringkasan desktop](screenshots/ringkasan-desktop.png)
- [Ringkasan mobile](screenshots/ringkasan-mobile.png)
