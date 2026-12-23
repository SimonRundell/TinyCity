-- Migration: one save per account -> multiple named save slots ("cities")
-- per account, with every city getting its own leaderboard entry.
--
-- Run this ONCE against a database that already has the original
-- single-save-per-account tc_saves/tc_leaderboard tables (i.e. you ran
-- api/sql/schema.sql before this feature existed). Do NOT re-run
-- api/sql/schema.sql over an existing database instead — its CREATE TABLE
-- IF NOT EXISTS statements won't touch existing tables at all, so you'd
-- silently keep the old structure.
--
-- Safe for your existing data: ADD COLUMN ... DEFAULT 'My City' backfills
-- that name onto your current save(s) automatically; the save_id backfill
-- below is a straight 1:1 join since the old schema only ever allowed one
-- save per account anyway.
--
--   mysql -u root -p tinycity < api/sql/migrations/001_multi_save_slots.sql

-- tc_saves: add the slot name, allow more than one row per account.
-- The new composite key is added BEFORE dropping the old one: it also
-- starts with user_id, so it can take over backing fk_tc_saves_user_id the
-- moment the old index is dropped — otherwise MySQL refuses to drop an
-- index a foreign key still depends on (error 1553).
ALTER TABLE tc_saves ADD COLUMN name VARCHAR(60) NOT NULL DEFAULT 'My City';
ALTER TABLE tc_saves ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE tc_saves ADD UNIQUE KEY uq_tc_saves_user_name (user_id, name);
ALTER TABLE tc_saves DROP INDEX uq_tc_saves_user_id;

-- tc_leaderboard: move from one row per account to one row per save.
ALTER TABLE tc_leaderboard ADD COLUMN save_id INT UNSIGNED NULL;

UPDATE tc_leaderboard l
  JOIN tc_saves s ON s.user_id = l.user_id
  SET l.save_id = s.id;

ALTER TABLE tc_leaderboard MODIFY COLUMN save_id INT UNSIGNED NOT NULL;
-- A plain (non-unique) index on user_id so fk_tc_leaderboard_user_id still
-- has something to lean on once its unique index is dropped next.
ALTER TABLE tc_leaderboard ADD KEY ix_tc_leaderboard_user_id (user_id);
ALTER TABLE tc_leaderboard DROP INDEX uq_tc_leaderboard_user_id;
ALTER TABLE tc_leaderboard ADD UNIQUE KEY uq_tc_leaderboard_save_id (save_id);
ALTER TABLE tc_leaderboard ADD CONSTRAINT fk_tc_leaderboard_save_id
  FOREIGN KEY (save_id) REFERENCES tc_saves (id) ON DELETE CASCADE;
