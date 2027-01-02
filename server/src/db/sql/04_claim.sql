-- Multi-user claim: node di-bind ke home setelah PIN cocok.
-- Jalankan: sudo mariadb iot_monitor < server/src/db/sql/04_claim.sql

ALTER TABLE nodes
  ADD COLUMN IF NOT EXISTS claim_pin_hash VARCHAR(255) NULL AFTER home_id,
  ADD COLUMN IF NOT EXISTS claimed_at INT UNSIGNED NULL AFTER claim_pin_hash;

-- Pastikan user yang sudah ada punya membership di home-nya
INSERT IGNORE INTO home_members (home_id, user_id, role)
SELECT h.id, h.owner_user_id, 'owner'
FROM homes h
WHERE h.owner_user_id IS NOT NULL;
