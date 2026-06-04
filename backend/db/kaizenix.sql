-- Kaizenix.com (Kaizenix backend) - Schema (MySQL 8.x)
-- Notes:
-- 1) Uses utf8mb4 for full Unicode support.
-- 2) Enforces foreign keys and optimized indexes.
-- 3) Seed data for `levels` included.

SET sql_mode = 'STRICT_ALL_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,TRADITIONAL';
SET time_zone = '+00:00';

CREATE DATABASE IF NOT EXISTS kaizenix
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kaizenix;

-- ----------------------------
-- levels
-- ----------------------------
CREATE TABLE IF NOT EXISTS levels (
  id INT NOT NULL,
  name_id VARCHAR(50) NOT NULL,
  name_en VARCHAR(50) NOT NULL,
  min_xp INT NOT NULL,
  max_xp INT NOT NULL,
  badge_color VARCHAR(20) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_levels_min_xp (min_xp),
  UNIQUE KEY uq_levels_max_xp (max_xp),
  CHECK (min_xp >= 0),
  CHECK (max_xp >= min_xp)
) ENGINE=InnoDB;

-- Seed data (deterministic)
INSERT INTO levels (id, name_id, name_en, min_xp, max_xp, badge_color) VALUES
  (1, 'Initiate', 'Initiate', 0, 199, 'Grey'),
  (2, 'Discipline', 'Discipline', 200, 499, 'Green'),
  (3, 'Ascendant', 'Ascendant', 500, 999, 'Blue'),
  (4, 'Warrior', 'Warrior', 1000, 1999, 'Purple'),
  (5, 'Elite', 'Elite', 2000, 3999, 'Gold'),
  (6, 'Legend', 'Legend', 4000, 2147483647, 'Red')
ON DUPLICATE KEY UPDATE
  name_id = VALUES(name_id),
  name_en = VALUES(name_en),
  min_xp = VALUES(min_xp),
  max_xp = VALUES(max_xp),
  badge_color = VALUES(badge_color);

-- ----------------------------
-- users
-- ----------------------------
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  uuid CHAR(36) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NULL,
  google_id VARCHAR(100) NULL,
  username VARCHAR(50) NOT NULL,
  bio VARCHAR(160) NULL,
  avatar_url VARCHAR(500) NULL,
  level_id INT NOT NULL DEFAULT 1,
  total_xp INT NOT NULL DEFAULT 0,
  streak_count INT NOT NULL DEFAULT 0,
  streak_best INT NOT NULL DEFAULT 0,
  last_checkin_at DATE NULL,
  preferred_lang ENUM('id','en') NOT NULL DEFAULT 'en',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_uuid (uuid),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_google_id (google_id),
  UNIQUE KEY uq_users_username (username),
  KEY idx_users_level_id (level_id),
  KEY idx_users_total_xp (total_xp),
  CONSTRAINT fk_users_level
    FOREIGN KEY (level_id) REFERENCES levels (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------
-- checkins
-- ----------------------------
CREATE TABLE IF NOT EXISTS checkins (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  checkin_date DATE NOT NULL,
  xp_earned INT NOT NULL DEFAULT 10,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_checkins_user_day (user_id, checkin_date),
  KEY idx_checkins_user_date (user_id, checkin_date),
  KEY idx_checkins_checkin_date (checkin_date),
  CONSTRAINT fk_checkins_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------
-- progress_entries
-- ----------------------------
CREATE TABLE IF NOT EXISTS progress_entries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  metric_type ENUM('weight','pushup') NOT NULL,
  value DECIMAL(8,2) NOT NULL,
  recorded_at DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_progress_user_metric_recorded (user_id, metric_type, recorded_at),
  KEY idx_progress_user_recorded (user_id, recorded_at),
  KEY idx_progress_metric_recorded (metric_type, recorded_at),
  CONSTRAINT fk_progress_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------
-- challenges
-- ----------------------------
CREATE TABLE IF NOT EXISTS challenges (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  type ENUM('daily','weekly','community','milestone') NOT NULL,
  title_id VARCHAR(255) NOT NULL,
  title_en VARCHAR(255) NOT NULL,
  description_id VARCHAR(500) NOT NULL,
  xp_reward INT NOT NULL,
  difficulty ENUM('easy','medium','hard') NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_challenges_type_time (type, starts_at, ends_at),
  KEY idx_challenges_time (starts_at, ends_at),
  CHECK (xp_reward >= 0),
  CONSTRAINT chk_challenges_time
    CHECK (ends_at >= starts_at)
) ENGINE=InnoDB;

-- ----------------------------
-- feed_posts
-- ----------------------------
CREATE TABLE IF NOT EXISTS feed_posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  content TEXT NOT NULL,
  post_type ENUM('progress','achievement','general') NOT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_feed_user_created (user_id, created_at),
  KEY idx_feed_created (created_at),
  KEY idx_feed_post_type_created (post_type, created_at),
  CONSTRAINT fk_feed_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------
-- Recommended session variables
-- ----------------------------
-- Ensure predictable strict behavior for app writes.
-- You can remove or override in runtime as needed.
SET SESSION sql_safe_updates = 1;
