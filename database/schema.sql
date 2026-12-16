CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admins_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS participants (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  unit VARCHAR(100) NOT NULL,
  name VARCHAR(100) NOT NULL DEFAULT '',
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_participants_unit (unit)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prizes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  label VARCHAR(40) NOT NULL,
  `year` SMALLINT UNSIGNED NOT NULL,
  unit_no TINYINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_prizes_year_unit (`year`, unit_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prewinners (
  participant_id INT UNSIGNED NOT NULL,
  prize_year SMALLINT UNSIGNED NOT NULL DEFAULT 2023,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (participant_id),
  CONSTRAINT fk_prewinners_participant
    FOREIGN KEY (participant_id) REFERENCES participants (id) ON DELETE CASCADE,
  CONSTRAINT chk_prewinners_year CHECK (prize_year = 2023)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS events (
  id TINYINT UNSIGNED NOT NULL,
  status ENUM('draft', 'running', 'finished') NOT NULL DEFAULT 'draft',
  run_no INT UNSIGNED NOT NULL DEFAULT 0,
  started_at DATETIME NULL,
  finished_at DATETIME NULL,
  display_variant VARCHAR(24) NOT NULL DEFAULT 'bola',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_events_single_row CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  participant_id INT UNSIGNED NOT NULL,
  prize_id INT UNSIGNED NOT NULL,
  turn_no TINYINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_assignments_participant (participant_id),
  UNIQUE KEY uq_assignments_prize (prize_id),
  UNIQUE KEY uq_assignments_turn (turn_no),
  CONSTRAINT fk_assignments_participant
    FOREIGN KEY (participant_id) REFERENCES participants (id) ON DELETE RESTRICT,
  CONSTRAINT fk_assignments_prize
    FOREIGN KEY (prize_id) REFERENCES prizes (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS draws (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  assignment_id INT UNSIGNED NOT NULL,
  participant_id INT UNSIGNED NOT NULL,
  prize_id INT UNSIGNED NOT NULL,
  prize_year SMALLINT UNSIGNED NOT NULL,
  turn_no TINYINT UNSIGNED NOT NULL,
  drawn_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_draws_assignment (assignment_id),
  UNIQUE KEY uq_draws_participant (participant_id),
  UNIQUE KEY uq_draws_prize (prize_id),
  UNIQUE KEY uq_draws_turn (turn_no),
  CONSTRAINT fk_draws_assignment
    FOREIGN KEY (assignment_id) REFERENCES assignments (id) ON DELETE RESTRICT,
  CONSTRAINT fk_draws_participant
    FOREIGN KEY (participant_id) REFERENCES participants (id) ON DELETE RESTRICT,
  CONSTRAINT fk_draws_prize
    FOREIGN KEY (prize_id) REFERENCES prizes (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor VARCHAR(50) NOT NULL,
  action VARCHAR(50) NOT NULL,
  detail TEXT NULL,
  ip VARCHAR(45) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
