-- =============================================================================
-- IoT Monitor — skema inti (MariaDB 10.6+)
-- Impor:
--   sudo mariadb iot_monitor < server/src/db/sql/01_schema.sql
--
-- Konvensi:
--   - Nama tabel: snake_case, jamak
--   - Waktu: INT UNSIGNED epoch detik UTC
--   - Kunci node = NODE_ID MQTT
--   - Perangkat unik: (node_id, device_id)
--   - Hanya backend yang menulis DB
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS users (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email           VARCHAR(190) NOT NULL,
  password_hash   VARCHAR(255) NOT NULL COMMENT 'argon2id',
  display_name    VARCHAR(100) NULL,
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  created_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  updated_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Akun login dashboard';

CREATE TABLE IF NOT EXISTS homes (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_user_id   INT UNSIGNED NULL,
  name            VARCHAR(100) NOT NULL DEFAULT 'Rumah Utama',
  timezone        VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
  created_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (id),
  KEY idx_homes_owner (owner_user_id),
  CONSTRAINT fk_homes_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS home_members (
  home_id         INT UNSIGNED NOT NULL,
  user_id         INT UNSIGNED NOT NULL,
  role            ENUM('owner','admin','member') NOT NULL DEFAULT 'member',
  created_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (home_id, user_id),
  CONSTRAINT fk_hm_home FOREIGN KEY (home_id) REFERENCES homes(id) ON DELETE CASCADE,
  CONSTRAINT fk_hm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nodes (
  id              VARCHAR(32) NOT NULL COMMENT '= NODE_ID = username MQTT',
  home_id         INT UNSIGNED NULL,
  name            VARCHAR(100) NOT NULL,
  fw_version      VARCHAR(32) NULL,
  last_seen_at    INT UNSIGNED NULL,
  last_status     ENUM('online','offline','unknown') NOT NULL DEFAULT 'unknown',
  created_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  updated_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (id),
  KEY idx_nodes_home (home_id),
  KEY idx_nodes_last_seen (last_seen_at),
  CONSTRAINT fk_nodes_home FOREIGN KEY (home_id) REFERENCES homes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS devices (
  node_id         VARCHAR(32) NOT NULL,
  device_id       VARCHAR(64) NOT NULL COMMENT 'id di telemetry e.g. lampu',
  name            VARCHAR(100) NOT NULL,
  room            VARCHAR(100) NULL,
  device_type     ENUM('lamp','plug','fan','sensor','camera','meter','other') NOT NULL DEFAULT 'lamp',
  load_kind       ENUM('load','main') NOT NULL DEFAULT 'load',
  rated_watt      DECIMAL(8,2) NULL DEFAULT 12.00,
  sort_order      INT NOT NULL DEFAULT 0,
  is_enabled      TINYINT(1) NOT NULL DEFAULT 1,
  created_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  updated_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (node_id, device_id),
  KEY idx_devices_room (room),
  CONSTRAINT fk_devices_node FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS telemetry_samples (
  node_id         VARCHAR(32) NOT NULL,
  device_id       VARCHAR(64) NOT NULL,
  sampled_at      INT UNSIGNED NOT NULL,
  watt            FLOAT NULL,
  volt            FLOAT NULL,
  amp             FLOAT NULL,
  kwh_total       DOUBLE NULL,
  is_on           TINYINT(1) NULL,
  PRIMARY KEY (node_id, device_id, sampled_at),
  KEY idx_telem_time (sampled_at),
  CONSTRAINT fk_telem_device FOREIGN KEY (node_id, device_id)
    REFERENCES devices(node_id, device_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS telemetry_hourly (
  node_id         VARCHAR(32) NOT NULL,
  device_id       VARCHAR(64) NOT NULL,
  hour_start      INT UNSIGNED NOT NULL COMMENT 'epoch UTC kelipatan 3600',
  kwh             DOUBLE NOT NULL DEFAULT 0,
  sum_watt        DOUBLE NOT NULL DEFAULT 0,
  sample_count    INT UNSIGNED NOT NULL DEFAULT 0,
  max_watt        DOUBLE NOT NULL DEFAULT 0,
  on_seconds      INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (node_id, device_id, hour_start),
  KEY idx_hourly_hour (hour_start),
  CONSTRAINT fk_hourly_device FOREIGN KEY (node_id, device_id)
    REFERENCES devices(node_id, device_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_log (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  home_id         INT UNSIGNED NULL,
  node_id         VARCHAR(32) NULL,
  device_id       VARCHAR(64) NULL,
  occurred_at     INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  event_kind      VARCHAR(32) NOT NULL,
  actor           ENUM('user','device','system') NULL,
  actor_user_id   INT UNSIGNED NULL,
  payload_json    JSON NULL,
  PRIMARY KEY (id),
  KEY idx_activity_time (occurred_at),
  KEY idx_activity_node_time (node_id, occurred_at),
  KEY idx_activity_kind (event_kind),
  CONSTRAINT fk_activity_home FOREIGN KEY (home_id) REFERENCES homes(id) ON DELETE SET NULL,
  CONSTRAINT fk_activity_user FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS command_log (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  node_id         VARCHAR(32) NOT NULL,
  device_id       VARCHAR(64) NULL,
  cmd_id          VARCHAR(64) NOT NULL,
  action          VARCHAR(32) NOT NULL,
  desired_on      TINYINT(1) NULL,
  state           ENUM('pending','ok','failed','timeout') NOT NULL DEFAULT 'pending',
  error_code      VARCHAR(64) NULL,
  requested_at    INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  finished_at     INT UNSIGNED NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cmd_id (cmd_id),
  KEY idx_cmd_node_time (node_id, requested_at),
  CONSTRAINT fk_cmd_node FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_settings (
  user_id              INT UNSIGNED NOT NULL,
  tariff_per_kwh       DECIMAL(10,2) NOT NULL DEFAULT 1444.70,
  monthly_target_kwh   DECIMAL(8,2) NOT NULL DEFAULT 300.00,
  default_home_id      INT UNSIGNED NULL,
  voltage              DECIMAL(6,1) NOT NULL DEFAULT 220.0,
  updated_at           INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (user_id),
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_settings_home FOREIGN KEY (default_home_id) REFERENCES homes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS schema_migrations (
  id              VARCHAR(64) NOT NULL,
  applied_at      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (id) VALUES ('01_schema')
  ON DUPLICATE KEY UPDATE id = id;

SELECT 'OK: skema 01_schema terpasang' AS status;
