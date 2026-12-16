-- Migrasi untuk database yang dibuat sebelum fitur pemilihan tampilan layar depan.
-- Jalankan SEKALI pada database lama. Database baru tidak memerlukan file ini.
-- Menambah kolom pengaturan tampilan tanpa menghapus peserta, hasil, atau pengaturan acara.

ALTER TABLE events
  ADD COLUMN display_variant VARCHAR(24) NOT NULL DEFAULT 'bola' AFTER finished_at;
