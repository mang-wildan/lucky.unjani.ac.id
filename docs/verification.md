# Laporan Verifikasi — Undian Fakultas UNJANI

- Tanggal: 2026-12-15
- Lingkungan: Windows, Node.js `v25.8.1`, npm `11.21.0`, MariaDB `10.4.32` (XAMPP), Chromium headless via `playwright-cli` (`HeadlessChrome/159`)
- Aplikasi: satu proses Express di `127.0.0.1:3000`, database `unjani_undian`
- Konfigurasi uji: 9 peserta aktif (Fakultas Hukum dan Fakultas Psikologi dinonaktifkan), prewinner Mobil 2023 = Fakultas Ekonomi dan Bisnis serta Fakultas Teknik

## 1. Test Otomatis

```
npm test
──────── 32 tests, 32 pass, 0 fail
```

Cakupan utama:

- **Unit:** format WIB, hash/verifikasi scrypt, perbandingan CSRF waktu-konstan, pembatasan login, kutipan CSV, netralisasi formula CSV, header/BOM CSV.
- **Integrasi database:** CRUD peserta, validasi nama dan duplikat case-insensitive, prewinner tepat 2 dan aktif, audit log, start atomik, urutan A–Z, pemetaan 2 Mobil 2023 + 7 Mobil 2026, 9 spin berurutan, ringkasan, undo, reset, dan penguncian konfigurasi setelah start.
- **Konkurensi:** dua permintaan spin bersamaan dengan `runId`/`expectedDrawn` yang sama hanya menghasilkan satu draw.
- **HTTP:** `/api/state` hanya berisi field publik, `/api/summary` tidak membocorkan pemenang sebelum selesai, `/api/spin` menolak content-type/origin/state basi, aset front tidak memuat nama peserta atau tahun hadiah, route admin terlindungi, cookie `HttpOnly`/`SameSite=Lax`, CSRF 403 tanpa token, login gagal 401, sukses 303, logout menghapus sesi, monitor JSON 401 tanpa sesi, dan CSV admin berisi hasil.

Verifikasi tambahan:

- Semua file JavaScript lolos `node --check`.
- `npm audit --omit=dev` → 0 vulnerability.
- `createApp()` menolak `SESSION_SECRET` kosong/singkat dengan pesan yang jelas.

## 2. Uji Browser (Chromium)

Alur yang dijalankan memakai UI sungguhan, bukan hanya memanggil service:

1. Login admin, redirect route terlindungi, dan logout.
2. Admin menonaktifkan 2 peserta, menyimpan 2 prewinner, lalu menekan **Mulai Undian** dengan dialog konfirmasi.
3. Layar depan dibuka di tab kedua. Sebelum spin, teks halaman tidak memuat nama peserta aktif.
4. SPIN menjalankan animasi roda lalu menampilkan modal nama + tahun; lanjut menurunkan jumlah segmen. Seluruh 9 putaran diselesaikan dan ringkasan menampilkan 9 kartu sesuai urutan A–Z serta komposisi 2 Mobil 2023 + 7 Mobil 2026.
5. Monitor admin memperbarui diri setelah spin pertama (status `Selesai`, sisa hadiah 8, tombol undo aktif) dan halaman admin berpindah ke status `Selesai` setelah putaran terakhir.
6. Undo terakhir diuji di browser pada siklus sebelumnya: konfirmasi, draw terakhir hilang, event kembali `running`, assignment tetap, dan audit `event_undo` tercatat.
7. Reset acara diuji dengan konfirmasi: draw/assignment terhapus, event `draft`, peserta dan prewinner tetap, audit tetap.
8. CRUD peserta lewat UI: tambah, nonaktifkan/aktifkan, ubah nama inline, dan hapus dengan konfirmasi. Audit `participant_add`, `participant_update`, dan `participant_delete` terlihat.
9. Ekspor CSV diunduh dari tombol admin: file `hasil-undian-202612151633.csv` (633 byte) berisi header dan 9 baris, lalu audit `Ekspor CSV` muncul.
10. Escape tidak menutup modal hasil; fokus kembali ke tombol SPIN setelah modal ditutup.
11. Konfeti terlihat pada modal hasil setelah spin.
12. Mode `prefers-reduced-motion`: putaran panjang dilewati, hasil tetap muncul dari backend.
13. Console browser: 0 error dan 0 warning pada pemeriksaan akhir halaman depan dan admin.

Ukuran yang diperiksa:

- Front 1920×1080: konten utama muat tanpa scroll vertikal.
- Front dan admin 390×844: `scrollWidth` = 390 (tidak ada scroll horizontal halaman); tabel admin memakai container scroll sendiri.
- Target sentuh yang terlihat pada halaman admin draft dan depan draft: tidak ada tombol/input/select/link di bawah 44 px.

## 3. Checklist UX

- [x] Palet hijau tua + emas, latar gelap, glow halus; tidak memakai emoji sebagai ikon (SVG inline).
- [x] Font judul Russo One dan body Inter di-host sendiri; tidak ada permintaan CDN saat runtime.
- [x] Tombol utama emas dengan teks hijau gelap; status disabled tetap memiliki teks yang terbaca.
- [x] Fokus keyboard terlihat (outline emas) pada tombol, input, select, dan modal.
- [x] Target sentuh minimal 44×44 px untuk kontrol yang diperiksa.
- [x] Modal memakai `<dialog>` native (focus trap), `aria-modal`, `aria-labelledby`/`aria-describedby`; Escape dicegah agar operator tidak menutup hasil tanpa sengaja.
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

Catatan: rasio dihitung dari nilai warna CSS; tidak dilakukan audit WCAG otomatis menyeluruh.

## 4. Yang Belum Diverifikasi

- Deploy nyata ke CentOS/AApanel, Nginx, dan HTTPS. Konfigurasi terdokumentasi di README, tetapi lingkungan tersebut tidak tersedia di sesi ini.
- Node.js 20 LTS belum dijalankan langsung; verifikasi runtime memakai Node 25.8.1. Kode memakai fitur yang tersedia di Node 20 (ESM, `node:test`, `fetch`, `crypto.scrypt`) dan tidak memakai API khusus Node 25.
- MySQL 8 dijalankan langsung; database lokal adalah MariaDB 10.4. Schema ditulis kompatibel untuk keduanya.
- Pengujian di Firefox/Safari.
- Pengujian dua perangkat fisik terpisah (admin dan proyektor). Pengujian browser memakai dua tab pada server yang sama; semua status tetap berasal dari server.
- Uji beban/volume besar atau beberapa proses Node. Rancangan ini sengaja satu proses dan satu event.
- Rate limit login yang mencapai blokir 429 di browser; pembatasan diuji sebagai unit test, bukan dengan mengunci akun demo.

## 5. Keadaan Lokal Setelah Verifikasi

Database pengembangan dikembalikan ke kondisi awal: 11 peserta aktif, 9 hadiah, event `draft`, tanpa draw, tanpa prewinner, tanpa akun admin. Akun admin sementara yang dipakai untuk pengujian sudah dihapus. Untuk mulai memakai aplikasi, jalankan `npm run admin:create -- admin` sesuai README. Database tes (`unjani_undian_test`) terpisah dan tidak dipakai oleh aplikasi.
