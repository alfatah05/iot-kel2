-- Token FCM per akun. Aman dijalankan ulang.
-- sudo mariadb iot_monitor < server/src/db/sql/05_push.sql

CREATE TABLE IF NOT EXISTS push_tokens (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED NOT NULL,
  token        VARCHAR(512) NOT NULL,
  platform     VARCHAR(16) NOT NULL DEFAULT 'android',
  updated_at   INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (id),
  UNIQUE KEY uq_push_token (token),
  KEY idx_push_user (user_id),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS push_sent (
  user_id     INT UNSIGNED NOT NULL,
  dedupe_key  VARCHAR(190) NOT NULL,
  sent_at     INT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, dedupe_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
