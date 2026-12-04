-- MariaDB schema for iot-kel2 (fase 2)
-- Install: sudo mariadb iot_monitor < server/src/db/schema.mariadb.sql

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP())
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS nodes (
  id           VARCHAR(32)  NOT NULL PRIMARY KEY,
  user_id      INT UNSIGNED NULL,
  name         VARCHAR(100) NOT NULL,
  fw_version   VARCHAR(32)  NULL,
  last_seen_at INT UNSIGNED NULL,
  created_at   INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  CONSTRAINT fk_nodes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS devices (
  node_id    VARCHAR(32) NOT NULL,
  dev_id     VARCHAR(64) NOT NULL,
  name       VARCHAR(100) NOT NULL,
  room       VARCHAR(100) NULL,
  type       ENUM('lamp','plug','fan','sensor','camera','meter') NOT NULL DEFAULT 'lamp',
  kind       ENUM('load','main') NOT NULL DEFAULT 'load',
  rated_watt DECIMAL(8,2) NULL DEFAULT 12,
  sort_order INT NOT NULL DEFAULT 0,
  created_at INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (node_id, dev_id),
  CONSTRAINT fk_devices_node FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS readings (
  node_id   VARCHAR(32) NOT NULL,
  dev_id    VARCHAR(64) NOT NULL,
  ts        INT UNSIGNED NOT NULL,
  watt      FLOAT NULL,
  volt      FLOAT NULL,
  amp       FLOAT NULL,
  kwh_total DOUBLE NULL,
  is_on     TINYINT(1) NULL,
  PRIMARY KEY (node_id, dev_id, ts),
  CONSTRAINT fk_readings_dev FOREIGN KEY (node_id, dev_id) REFERENCES devices(node_id, dev_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS rollups_hourly (
  node_id    VARCHAR(32) NOT NULL,
  dev_id     VARCHAR(64) NOT NULL,
  hour_ts    INT UNSIGNED NOT NULL,
  kwh        DOUBLE NOT NULL DEFAULT 0,
  sum_w      DOUBLE NOT NULL DEFAULT 0,
  samples    INT UNSIGNED NOT NULL DEFAULT 0,
  max_w      DOUBLE NOT NULL DEFAULT 0,
  on_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (node_id, dev_id, hour_ts),
  CONSTRAINT fk_rollups_dev FOREIGN KEY (node_id, dev_id) REFERENCES devices(node_id, dev_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS events (
  id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  node_id VARCHAR(32) NULL,
  dev_id  VARCHAR(64) NULL,
  ts      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  kind    VARCHAR(32) NOT NULL,
  actor   VARCHAR(16) NULL,
  data    JSON NULL,
  KEY idx_events_ts (ts),
  KEY idx_events_node_ts (node_id, ts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS settings (
  user_id            INT UNSIGNED NOT NULL PRIMARY KEY,
  tariff_per_kwh     DECIMAL(10,2) NOT NULL DEFAULT 1444.70,
  monthly_target_kwh DECIMAL(8,2)  NOT NULL DEFAULT 300,
  home_name          VARCHAR(100)  NOT NULL DEFAULT 'Rumah Utama',
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
