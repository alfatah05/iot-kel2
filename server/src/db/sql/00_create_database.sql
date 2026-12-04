-- =============================================================================
-- IoT Monitor — buat database & user aplikasi
-- Jalankan sekali sebagai root MariaDB:
--   sudo mariadb < server/src/db/sql/00_create_database.sql
-- Ganti password di bawah SEBELUM production, sinkronkan ke .env (DB_PASS).
-- =============================================================================

CREATE DATABASE IF NOT EXISTS iot_monitor
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'iot_app'@'localhost' IDENTIFIED BY 'ganti-password-db';
CREATE USER IF NOT EXISTS 'iot_app'@'127.0.0.1' IDENTIFIED BY 'ganti-password-db';

GRANT SELECT, INSERT, UPDATE, DELETE ON iot_monitor.* TO 'iot_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON iot_monitor.* TO 'iot_app'@'127.0.0.1';

FLUSH PRIVILEGES;

SELECT 'OK: database iot_monitor + user iot_app siap' AS status;
