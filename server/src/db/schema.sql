-- Skema SQLite untuk IoT Monitor.
-- Waktu disimpan sebagai epoch detik (UTC). Pengelompokan harian memakai offset zona waktu dari konfigurasi.
-- Jalankan lewat server/src/db/migrate.js (PRAGMA user_version dipakai sebagai nomor migrasi).

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,                 -- argon2id
  created_at    INTEGER NOT NULL DEFAULT (unixepoch())
);

-- ESP32 fisik. Satu node = satu koneksi WebSocket.
CREATE TABLE IF NOT EXISTS nodes (
  id           INTEGER PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  token_hash   TEXT NOT NULL UNIQUE,           -- SHA-256 heksadesimal dari token acak 32 byte
  fw_version   TEXT,
  last_seen_at INTEGER,
  revoked_at   INTEGER,
  created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Perangkat yang dikendalikan/diukur. Satu node boleh punya banyak device.
CREATE TABLE IF NOT EXISTS devices (
  id         TEXT PRIMARY KEY,                 -- slug yang sama dengan "id" di protokol, mis. "teras"
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id    INTEGER REFERENCES nodes(id) ON DELETE SET NULL,
  name       TEXT NOT NULL,
  room       TEXT,
  type       TEXT NOT NULL CHECK (type IN ('lamp','plug','fan','sensor','camera','meter')),
  kind       TEXT NOT NULL DEFAULT 'load' CHECK (kind IN ('load','main')),  -- 'main' = meter utama rumah
  rated_watt REAL,                             -- daya terukur/nominal, untuk perkiraan bila tak ada pengukuran
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_devices_user ON devices(user_id);
CREATE INDEX IF NOT EXISTS idx_devices_node ON devices(node_id);

-- Sampel mentah. Maksimal 1 per 60 detik per device. Dihapus setelah RAW_RETENTION_DAYS (default 7).
CREATE TABLE IF NOT EXISTS readings (
  device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  ts        INTEGER NOT NULL,
  watt      REAL,
  volt      REAL,
  amp       REAL,
  kwh_total REAL,                              -- kWh kumulatif dari meter (untuk deteksi reset)
  is_on     INTEGER,
  PRIMARY KEY (device_id, ts)
) WITHOUT ROWID;

-- Agregasi per jam, diisi saat telemetri masuk (upsert). Sumber data halaman Usage.
CREATE TABLE IF NOT EXISTS rollups_hourly (
  device_id  TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  hour_ts    INTEGER NOT NULL,                 -- awal jam, epoch detik UTC (kelipatan 3600)
  kwh        REAL NOT NULL DEFAULT 0,
  sum_w      REAL NOT NULL DEFAULT 0,          -- jumlah watt semua sampel (rata-rata = sum_w / samples)
  samples    INTEGER NOT NULL DEFAULT 0,
  max_w      REAL NOT NULL DEFAULT 0,
  on_seconds INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (device_id, hour_ts)
) WITHOUT ROWID;

-- Log aktivitas untuk halaman Activity.
CREATE TABLE IF NOT EXISTS events (
  id        INTEGER PRIMARY KEY,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id TEXT REFERENCES devices(id) ON DELETE SET NULL,
  node_id   INTEGER REFERENCES nodes(id) ON DELETE SET NULL,
  ts        INTEGER NOT NULL DEFAULT (unixepoch()),
  kind      TEXT NOT NULL,                     -- turned_on, turned_off, went_offline, came_online, overcurrent, relay_fault, ...
  by        TEXT,                              -- 'user', 'device' (tombol fisik), 'system'
  data      TEXT                               -- JSON opsional
);
CREATE INDEX IF NOT EXISTS idx_events_user_ts ON events(user_id, ts DESC);

CREATE TABLE IF NOT EXISTS settings (
  user_id            INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  tariff_per_kwh     REAL NOT NULL DEFAULT 1444.7,
  monthly_target_kwh REAL NOT NULL DEFAULT 300,
  home_name          TEXT NOT NULL DEFAULT 'Rumah Utama'
);

-- ---------------------------------------------------------------------------
-- Contoh query (halaman Usage, periode 7 hari, offset WIB = 25200 detik)
--
-- Total per hari:
--   SELECT date(hour_ts + :tz, 'unixepoch') AS day, SUM(kwh) AS kwh
--   FROM rollups_hourly
--   WHERE device_id IN (SELECT id FROM devices WHERE user_id = :uid AND kind = 'load')
--     AND hour_ts >= :from
--   GROUP BY day ORDER BY day;
--
-- Rincian per perangkat:
--   SELECT device_id, SUM(kwh) AS kwh
--   FROM rollups_hourly WHERE hour_ts >= :from
--   GROUP BY device_id ORDER BY kwh DESC;
--
-- Beban lain = SUM(kwh perangkat kind='main') - SUM(kwh perangkat kind='load'), minimal 0.
-- ---------------------------------------------------------------------------
