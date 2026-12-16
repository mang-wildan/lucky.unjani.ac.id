# Laporan Verifikasi — Undian Fakultas UNJANI

- Tanggal: 2026-12-16
- Lingkungan: Windows, Node.js `v25.8.1`, npm `11.21.0`, MariaDB `10.4.32` (XAMPP), Chromium headless via `playwright-cli` (`HeadlessChrome/159`)
- Amendemen yang diverifikasi: **Unit Kerja + Nama** untuk urutan A–Z, **hasil publik tanpa Nama** (hanya Unit Kerja + hadiah), **latar putih**, logo resmi, dan **10 varian panggung undian** beserta tipografi barunya
- Aplikasi utama: satu proses Express di `127.0.0.1:3000`, database pengembangan `unjani_undian`
- Verifikasi varian memakai database tes terpisah `unjani_undian_test` dan server sementara di `127.0.0.1:3001`; database pengembangan tidak direset atau di-spin oleh proses verifikasi.

## 1. Test Otomatis

```
npm test
──────── 33 tests, 33 pass, 0 fail

npm audit --omit=dev
found 0 vulnerabilities
```

Perubahan cakupan test untuk amendemen varian:

- test aset front kini membaca `index.html`, `style.css`, `variants.css`, `js/front.js`, `js/confetti.js`, dan **seluruh 12 modul** di `public/js/variants/` (metadata, helper, dan 10 varian);
- memastikan tidak ada Nama peserta, nama Unit Kerja, tahun hadiah (`Mobil 2023`/`Mobil 2026`), atau URL CDN di aset front;
- memastikan seluruh modul varian, font self-hosted baru, logo, dan favicon tersaji dengan status 200;
- cakupan API/DB sebelumnya tetap lulus: urutan A–Z berbasis Nama, prewinner, transaksi spin, anti-double-spin, undo/reset, admin, CSRF, CSV, dan audit log.

Verifikasi tambahan:

- Pemeriksaan sintaks untuk seluruh file JavaScript di `src/`, `routes/`, `scripts/`, dan `public/js/` (termasuk 10 modul varian).
- `npm audit --omit=dev` → 0 vulnerability.

## 2. Uji Browser (Chromium)

### 2.1 Idle dan tata letak

- Kesepuluh varian dimuat di `1920×1080`; **0 console error/0 warning**, `scrollWidth = 1920`, `scrollHeight = 1080` (tanpa scroll halaman). Pratinjau gabungan: [10-varian.png](screenshots/10-varian.png).
- Kesepuluh varian dimuat ulang di `390×844`; tidak ada overflow horizontal. Tinggi halaman 896–1074 px karena header, panggung, panel kontrol, dan footer tersusun vertikal.
- Header baru rata kiri dengan logo, judul Sora, dan label kecil; font **Sora** dan **DM Sans** termuat dari file lokal, **IBM Plex Mono** dipakai pada label mesin/papan, dan **Cormorant Garamond** aktif pada varian 03 Amplop Bersegel.
- Tombol aksi berubah sesuai varian (Kocok, Jalankan, Buka Amplop, Tarik Kartu, Jatuhkan, Buka Brankas, Buka Tirai, Cetak, Undi). Pemilih **Tampilan** di footer menampilkan 10 opsi dan default **01 Kocok Bola**.
- Varian 08 Nota Undian memakai carriage/rail printer di atas kertas; varian 05 Papan Marmer tidak menampilkan overflow; varian 01 dan 05 berukuran 600×600, varian 02 berukuran 820×605, varian 08 menyesuaikan tinggi konten (566 px di desktop), varian lain 760×605.

### 2.2 Alur undian nyata

Pengujian alur nyata dilakukan terhadap `POST /api/spin` di database tes dengan state acara `running`:

1. Varian **01–09** dijalankan bergantian di `1920×1080`. Setiap varian: muat halaman → klik tombol aksi → animasi → modal hasil → klik **Lanjut** → panggung reset ke idle dan tombol aktif kembali. Semua berhasil, 0 error JavaScript, fokus modal berada di `#resultContinue`, fokus setelah tutup kembali ke `#spinButton`.
2. Varian **10 Domino** dijalankan di `390×844`. Modal hasil berukuran 367×390 px di dalam viewport, menampilkan Unit Kerja panjang dua baris + hadiah, konfeti tampil, fokus benar, dan panggung kembali idle setelah **Lanjut**.
3. Seluruh 10 varian diuji juga pada level panggung dengan data mock Unit Kerja panjang `Fakultas Ilmu Sosial dan Ilmu Politik` / `Mobil 2026`; semua state reveal tampil dan tidak ada console error. (Harness sementara sudah dihapus sebelum commit.)
4. Setelah 9 undian selesai, tombol modal berubah menjadi **Lihat Ringkasan**; ringkasan menampilkan 9 kartu Unit Kerja + hadiah, 3 kolom di desktop dan 1 kolom di mobile, tanpa Nama peserta. Bukti: [ringkasan-desktop.png](screenshots/ringkasan-desktop.png), [ringkasan-mobile.png](screenshots/ringkasan-mobile.png).
5. Modal hasil desktop dan mobile: [modal-hasil-desktop.png](screenshots/modal-hasil-desktop.png), [modal-hasil-mobile.png](screenshots/modal-hasil-mobile.png).
6. Teks Nama peserta fixture diperiksa pada DOM setiap varian dan setelah ringkasan; **tidak ditemukan**. API publik tetap hanya mengirim Unit Kerja + hadiah.

### 2.3 Skenario tambahan

- **Pemilih tampilan:** di mobile, memilih `03 - Amplop Bersegel` dari pemilih mengubah URL menjadi `?varian=3`, memuat ulang, dan menampilkan judul, CTA, serta status varian Amplop Bersegel.
- **Dua layar bersamaan:** dua tab memulai spin dari state yang sama; satu mendapat hasil, tab lain menerima 409, menampilkan toast "Status undian sudah berubah. Layar ini sudah disinkronkan.", mereset panggung, menyinkronkan progres ke undian berikutnya, dan mengaktifkan kembali tombol.
- **Reduced motion:** `prefers-reduced-motion: reduce` pada varian 01 dan 10; modal muncul dalam ±0,23–0,27 detik (tanpa menunggu animasi panjang), hasil benar, panggung tetap bisa di-reset, tanpa error.
- **Keamanan aset:** halaman memakai CSP self-only; tidak ada request font/script/gambar eksternal. `http(s)://` tidak ada di `index.html`; tidak ada `localStorage`/`sessionStorage`.

## 3. Checklist UX

- [x] Sepuluh varian panggung yang benar-benar berbeda mekanismenya, bukan sekadar skin roda.
- [x] Latar putih pada layar depan, login, dan admin; aksen hijau–emas; logo resmi di header, login, topbar admin, dan favicon.
- [x] Font self-hosted: Sora, DM Sans, IBM Plex Mono, Cormorant Garamond (varian 03); font lama tetap untuk admin/login. Tidak ada CDN.
- [x] Tombol utama emas dengan teks hijau gelap; status disabled terbaca; target sentuh minimal 44×44 px untuk kontrol.
- [x] Fokus keyboard terlihat; setelah modal tertutup fokus kembali ke tombol aksi atau judul ringkasan.
- [x] Modal memakai `<dialog>` native, `aria-modal`, `aria-labelledby`/`aria-describedby`; Escape dicegah; tombol **Lanjut** menerima fokus.
- [x] Status dinamis memakai `role="status"`/`aria-live`; toast error memakai `role="alert"`; panggung visual ditandai `aria-hidden` dan dijelaskan oleh judul tersembunyi.
- [x] `prefers-reduced-motion` melewati animasi panjang dan konfeti; tombol tetap berfungsi.
- [x] Responsif 390–1920 px; tidak ada scroll horizontal; ringkasan mobile satu kolom.
- [x] Hasil publik selalu Unit Kerja + hadiah; Nama peserta tidak ditampilkan dan tidak dikirim ke front.
- [x] Pemilih tampilan dinonaktifkan selama animasi agar tidak memuat ulang di tengah undian.
- [x] Kontras kombinasi utama dihitung:
  - teks `#0B2A1C` pada latar `#FFFFFF` = 15,42:1
  - muted `#4F6357` pada `#FFFFFF` = 6,45:1; pada surface-2 `#F5F9F6` = 6,07:1
  - emas gelap `#8A6500` pada `#FFFFFF` = 5,33:1
  - hijau `#127342` pada `#FFFFFF` = 5,90:1
  - teks tombol `#052416` pada emas `#F5C518` = 10,14:1
  - teks error `#8A1C1C` pada `#FDECEC` = 8,12:1

Catatan: rasio dihitung dari nilai warna CSS; tidak dilakukan audit WCAG otomatis menyeluruh. Elemen mekanik yang dekoratif (mis. teks outline `MOBIL`, papan split-flap, panggung) bersifat visual dan tidak menjadi satu-satunya pembawa hasil; hasil resmi diumumkan di modal dan status.

## 4. Yang Belum Diverifikasi

- Deploy nyata ke CentOS/AApanel, Nginx, dan HTTPS belum dijalankan di lingkungan ini.
- Node.js 20 LTS belum dijalankan langsung; verifikasi runtime memakai Node 25.8.1.
- MySQL 8 belum dijalankan langsung; database lokal adalah MariaDB 10.4.
- Pengujian di Firefox/Safari/Edge; varian memakai Web Animations API, Canvas 2D, `backdrop-filter`/`<dialog>` yang diuji di Chromium.
- Pengujian dua perangkat fisik terpisah (admin dan proyektor); skenario dua tab sudah diuji di server yang sama.
- Uji beban atau beberapa proses Node; rancangan tetap satu proses dan satu event.
- Uji visual ulang undo/reset/CRUD/CSV di browser setelah amendemen varian; alur tersebut tidak diubah dan tetap dicakup test otomatis.

## 5. Keadaan Lokal Setelah Verifikasi

- Database pengembangan `unjani_undian` **tidak direset, tidak di-spin, dan tidak diubah** oleh proses verifikasi varian; semua fixture, spin, dan pengujian memakai `unjani_undian_test`. Data operator (peserta, prewinner, akun admin, dan status event) dipertahankan.
- Event pengembangan sedang berjalan dan dioperasikan operator (`runId = 2`); jumlah undian berubah mengikuti acara. Verifikasi hanya melakukan pembacaan `GET /api/state` dan pemuatan halaman di port 3000, tanpa spin/reset.
- Layar depan produksi di `http://127.0.0.1:3000/` sudah memakai 10 varian; halaman dimuat ulang tanpa error. Server pengembangan tetap berjalan.
- Server sementara port `3001` sudah dihentikan setelah verifikasi. Database tes `unjani_undian_test` tetap terpisah dan tidak dipakai aplikasi.
- Berkas roda lama (`public/js/wheel.js`, markup roda di `index.html`, CSS `.wheel-*`) sudah dihapus/dibersihkan; `public/js/front.js` sekarang menjadi pengendali 10 varian.

## 6. Bukti Visual

- [Pratinjau 10 varian](screenshots/10-varian.png)
- [Modal hasil desktop](screenshots/modal-hasil-desktop.png)
- [Modal hasil mobile](screenshots/modal-hasil-mobile.png)
- [Ringkasan desktop](screenshots/ringkasan-desktop.png)
- [Ringkasan mobile](screenshots/ringkasan-mobile.png)
