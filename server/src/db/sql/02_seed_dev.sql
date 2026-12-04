-- Seed opsional (dev)
INSERT INTO homes (id, name, timezone)
VALUES (1, 'Rumah Utama', 'Asia/Jakarta')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO nodes (id, home_id, name, last_status)
VALUES ('lampu1', 1, 'Lampu 1', 'unknown')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO devices (node_id, device_id, name, room, device_type, rated_watt)
VALUES ('lampu1', 'lampu', 'Lampu utama', 'Utama', 'lamp', 12.00)
ON DUPLICATE KEY UPDATE name = VALUES(name);

SELECT 'OK: seed dev' AS status;
