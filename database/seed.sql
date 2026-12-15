INSERT INTO participants (unit)
SELECT seed.unit
FROM (
  SELECT 'Fakultas Hukum' AS unit
  UNION ALL SELECT 'Fakultas Kedokteran'
  UNION ALL SELECT 'Fakultas Psikologi'
  UNION ALL SELECT 'Fakultas Kedokteran Gigi'
  UNION ALL SELECT 'Fakultas Ilmu Sosial dan Ilmu Politik'
  UNION ALL SELECT 'Fakultas Ilmu dan Teknologi Kesehatan'
  UNION ALL SELECT 'Fakultas Sains dan Informatika'
  UNION ALL SELECT 'Fakultas Farmasi'
  UNION ALL SELECT 'Fakultas Teknik'
  UNION ALL SELECT 'Fakultas Teknologi Manufaktur'
  UNION ALL SELECT 'Fakultas Ekonomi dan Bisnis'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM participants);

INSERT IGNORE INTO prizes (label, `year`, unit_no) VALUES
  ('Mobil 2026', 2026, 1),
  ('Mobil 2026', 2026, 2),
  ('Mobil 2026', 2026, 3),
  ('Mobil 2026', 2026, 4),
  ('Mobil 2026', 2026, 5),
  ('Mobil 2026', 2026, 6),
  ('Mobil 2026', 2026, 7),
  ('Mobil 2023', 2023, 1),
  ('Mobil 2023', 2023, 2);

INSERT IGNORE INTO events (id, status, run_no) VALUES (1, 'draft', 0);
