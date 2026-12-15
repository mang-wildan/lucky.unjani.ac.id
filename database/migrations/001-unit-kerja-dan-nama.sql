-- Migrasi untuk database yang dibuat sebelum koreksi "Unit Kerja + Nama".
-- Jalankan SEKALI pada database lama. Database baru tidak memerlukan file ini.
-- Setelah migrasi, kolom nama peserta lama tetap dipertahankan sebagai Unit Kerja,
-- sedangkan kolom Nama baru diisi kosong dan dapat dilengkapi lewat panel admin.

ALTER TABLE participants
  CHANGE COLUMN name unit VARCHAR(100) NOT NULL;

ALTER TABLE participants
  ADD COLUMN name VARCHAR(100) NOT NULL DEFAULT '' AFTER unit;

ALTER TABLE participants
  DROP INDEX uq_participants_name,
  ADD UNIQUE KEY uq_participants_unit (unit);
