-- =============================================================================
-- IoT Monitor — buat database & user aplikasi
--
--   sudo mariadb < server/src/db/sql/00_create_database.sql
--
-- Ganti password 'ganti-password-db' (dua CREATE USER) lalu samakan DB_PASS di .env
-- =============================================================================

CREATE DATABASE IF NOT EXISTS iot_monitor
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

DROP USER IF EXISTS 'iot_app'@'localhost';
DROP USER IF EXISTS 'iot_app'@'127.0.0.1';

CREATE USER 'iot_app'@'localhost' IDENTIFIED BY 'ganti-password-db';
CREATE USER 'iot_app'@'127.0.0.1' IDENTIFIED BY 'ganti-password-db';

GRANT SELECT, INSERT, UPDATE, DELETE ON iot_monitor.* TO 'iot_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON iot_monitor.* TO 'iot_app'@'127.0.0.1';

FLUSH PRIVILEGES;

SELECT user, host FROM mysql.user WHERE user = 'iot_app';
SELECT 'OK: iot_monitor + iot_app siap' AS status;
