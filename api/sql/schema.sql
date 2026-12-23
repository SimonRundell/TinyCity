-- Tiny City backend schema.
-- Run this once against your MySQL/MariaDB database (HeidiSQL, phpMyAdmin,
-- or `mysql -u root -p tinycity < schema.sql`). Safe to re-run: every
-- statement uses IF NOT EXISTS.
--
-- Collation note (per project convention): utf8mb4_unicode_ci works on both
-- older MariaDB and MySQL. Switch to utf8mb4_uca1400_ai_ci only if you know
-- the target server is MariaDB 11.4+.

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS tc_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(60) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tc_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tc_password_resets (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_tc_password_resets_token_hash (token_hash),
  CONSTRAINT fk_tc_password_resets_user_id FOREIGN KEY (user_id) REFERENCES tc_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Multiple save slots ("cities") per account, each independently named.
-- Upgrading an existing database that predates this? Don't re-run this file
-- over it — run api/sql/migrations/001_multi_save_slots.sql instead, which
-- alters the old one-save-per-account tables in place without losing data.
CREATE TABLE IF NOT EXISTS tc_saves (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  name VARCHAR(60) NOT NULL DEFAULT 'My City',
  data LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tc_saves_user_name (user_id, name),
  CONSTRAINT fk_tc_saves_user_id FOREIGN KEY (user_id) REFERENCES tc_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One row per save/city (not per account) — every city gets its own
-- leaderboard entry, recomputed and upserted every time that city's save is
-- pushed to the cloud (see api/saves/save.php + api/lib/Score.php). Deleting
-- a save removes its leaderboard entry too, via the save_id cascade.
CREATE TABLE IF NOT EXISTS tc_leaderboard (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  save_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  score INT UNSIGNED NOT NULL,
  population INT UNSIGNED NOT NULL,
  cash INT NOT NULL,
  tier TINYINT UNSIGNED NOT NULL,
  avg_happiness TINYINT UNSIGNED NOT NULL,
  achieved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tc_leaderboard_save_id (save_id),
  KEY ix_tc_leaderboard_score (score),
  CONSTRAINT fk_tc_leaderboard_save_id FOREIGN KEY (save_id) REFERENCES tc_saves (id) ON DELETE CASCADE,
  CONSTRAINT fk_tc_leaderboard_user_id FOREIGN KEY (user_id) REFERENCES tc_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
