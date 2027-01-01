-- Jalankan sekali untuk database yang sudah ada:
--   sudo mariadb iot_monitor < server/src/db/sql/03_add_voltage.sql
ALTER TABLE user_settings
  ADD COLUMN IF NOT EXISTS voltage DECIMAL(6,1) NOT NULL DEFAULT 220.0;
