# Database — MariaDB

Status: **rancangan, belum ada di kode.** Backend saat ini menyimpan state di memori dan config retained di broker.
Database dipakai mulai fase 2 (riwayat ON/OFF, kWh harian, log aktivitas). MariaDB sudah terpasang di VPS dan belum
dipakai proyek ini.

Aturan:

- Hanya **backend Node** yang membaca/menulis database. Broker dan browser tidak.
- MariaDB hanya listen di `127.0.0.1:3306`; port 3306 tidak dibuka di UFW.
- Aplikasi memakai user sendiri dengan hak terbatas, bukan `root`.
- Waktu disimpan sebagai epoch detik (UTC), seperti protokol dan skema lama.

## 1. Cek MariaDB di VPS

```bash
sudo systemctl status mariadb
mariadb --version
sudo ss -tlnp | grep 3306            # harus 127.0.0.1:3306 (bukan 0.0.0.0)
```

Jika `0.0.0.0`, ubah `bind-address = 127.0.0.1` di `/etc/mysql/mariadb.conf.d/50-server.cnf`, lalu
`sudo systemctl restart mariadb`.

## 2. Membuat database dan user

```bash
sudo mariadb
```

```sql
CREATE DATABASE iot_monitor CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- dua host supaya cocok baik lewat socket 'localhost' maupun TCP 127.0.0.1
CREATE USER 'iot_app'@'localhost'  IDENTIFIED BY '<password-db>';
CREATE USER 'iot_app'@'127.0.0.1'  IDENTIFIED BY '<password-db>';

GRANT SELECT, INSERT, UPDATE, DELETE ON iot_monitor.* TO 'iot_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON iot_monitor.* TO 'iot_app'@'127.0.0.1';
FLUSH PRIVILEGES;
```

User `iot_app` sengaja tidak punya `CREATE/ALTER`. Skema dipasang manual sebagai admin:

```bash
sudo mariadb iot_monitor < server/src/db/schema.mariadb.sql    # file ini dibuat saat fase 2, isinya dari bagian 5
```

Tes dari host:

```bash
mariadb -h 127.0.0.1 -P 3306 -u iot_app -p iot_monitor -e "SELECT 1"
```

## 3. Variabel `.env`

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=iot_monitor
DB_USER=iot_app
DB_PASS=<password-db>
DB_POOL=5
```

`DB_POOL=5` cukup: backend ini kecil, dan MariaDB berbagi RAM (±2 GB) dengan layanan lain di VPS.

## 4. Koneksi dari Node (rencana)

Driver `mysql2` (kompatibel dengan MariaDB), ditambahkan ke `server/package.json` di fase 2.

```js
import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  connectionLimit: Number(process.env.DB_POOL || 5),
  waitForConnections: true,
});

// Semua sesi memakai UTC supaya FROM_UNIXTIME() tidak bergeser mengikuti zona waktu server.
pool.on('connection', (conn) => conn.query("SET time_zone = '+00:00'"));
```

Backend tidak boleh berhenti melayani perintah hanya karena database mati: kegagalan menulis riwayat dicatat di log,
sedangkan jalur MQTT (perintah, ack, status online) tetap jalan dari memori.

## 5. Skema (rancangan MariaDB)

Pengganti `server/src/db/schema.sql` yang masih SQLite dan masih bergaya WebSocket (`token_hash`).
Perbedaan penting dari skema lama:

- Node memakai `NODE_ID` (sama dengan username MQTT) sebagai kunci. Tidak ada `token_hash`: ESP berautentikasi ke broker.
- ID perangkat (`lampu`) hanya unik **di dalam satu node** (lihat [PROTOCOL.md](./PROTOCOL.md)), jadi kuncinya `(node_id, dev_id)`.
- Kolom `by` diganti `actor` karena `BY` kata terlarang di SQL.

```sql
CREATE TABLE users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,                       -- argon2id
  created_at    INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP())
) ENGINE=InnoDB;

-- ESP32 fisik. Node auto-register di memori saat pesan pertama masuk;
-- barisnya dibuat saat node dicatat (user_id boleh kosong sampai diklaim).
CREATE TABLE nodes (
  id           VARCHAR(32)  NOT NULL PRIMARY KEY,            -- = NODE_ID = username MQTT
  user_id      INT UNSIGNED NULL,
  name         VARCHAR(100) NOT NULL,
  fw_version   VARCHAR(32)  NULL,
  last_seen_at INT UNSIGNED NULL,
  created_at   INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  CONSTRAINT fk_nodes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE devices (
  node_id    VARCHAR(32) NOT NULL,
  dev_id     VARCHAR(64) NOT NULL,                           -- "id" di telemetry devs[]
  name       VARCHAR(100) NOT NULL,
  room       VARCHAR(100) NULL,
  type       ENUM('lamp','plug','fan','sensor','camera','meter') NOT NULL,
  kind       ENUM('load','main') NOT NULL DEFAULT 'load',    -- 'main' = meter utama rumah
  rated_watt DECIMAL(8,2) NULL,                              -- dasar estimasi bila tidak ada pengukuran
  sort_order INT NOT NULL DEFAULT 0,
  created_at INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  PRIMARY KEY (node_id, dev_id),
  CONSTRAINT fk_devices_node FOREIGN KEY (node_id) REFERENCES nodes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Sampel mentah, maksimal 1 per 60 detik per perangkat. Dihapus setelah RAW_RETENTION_DAYS.
CREATE TABLE readings (
  node_id   VARCHAR(32) NOT NULL,
  dev_id    VARCHAR(64) NOT NULL,
  ts        INT UNSIGNED NOT NULL,
  watt      FLOAT NULL,
  volt      FLOAT NULL,
  amp       FLOAT NULL,
  kwh_total DOUBLE NULL,                                     -- kumulatif dari meter (deteksi reset)
  is_on     TINYINT(1) NULL,
  PRIMARY KEY (node_id, dev_id, ts),
  CONSTRAINT fk_readings_dev FOREIGN KEY (node_id, dev_id) REFERENCES devices(node_id, dev_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Agregasi per jam (sumber halaman Usage), diisi saat telemetri masuk.
CREATE TABLE rollups_hourly (
  node_id    VARCHAR(32) NOT NULL,
  dev_id     VARCHAR(64) NOT NULL,
  hour_ts    INT UNSIGNED NOT NULL,                          -- awal jam, epoch UTC (kelipatan 3600)
  kwh        DOUBLE NOT NULL DEFAULT 0,
  sum_w      DOUBLE NOT NULL DEFAULT 0,
  samples    INT UNSIGNED NOT NULL DEFAULT 0,
  max_w      DOUBLE NOT NULL DEFAULT 0,
  on_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (node_id, dev_id, hour_ts),
  CONSTRAINT fk_rollups_dev FOREIGN KEY (node_id, dev_id) REFERENCES devices(node_id, dev_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Log aktivitas (halaman Activity).
CREATE TABLE events (
  id      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  node_id VARCHAR(32) NULL,
  dev_id  VARCHAR(64) NULL,
  ts      INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
  kind    VARCHAR(32) NOT NULL,                              -- turned_on, turned_off, came_online, went_offline, cmd_timeout, ...
  actor   VARCHAR(16) NULL,                                  -- 'user', 'device', 'system'
  data    JSON NULL,
  KEY idx_events_ts (ts),
  KEY idx_events_node_ts (node_id, ts)
) ENGINE=InnoDB;

CREATE TABLE settings (
  user_id            INT UNSIGNED NOT NULL PRIMARY KEY,
  tariff_per_kwh     DECIMAL(10,2) NOT NULL DEFAULT 1444.70,
  monthly_target_kwh DECIMAL(8,2)  NOT NULL DEFAULT 300,
  home_name          VARCHAR(100)  NOT NULL DEFAULT 'Rumah Utama',
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
```

## 6. Apa yang ditulis ke database, dan kapan

| Kejadian di MQTT | Tulisan di database |
|---|---|
| `iot/<node>/status` berubah `online`/`offline` | `events` (`came_online` / `went_offline`), update `nodes.last_seen_at` |
| `iot/<node>/telemetry` tiap 15 detik | `readings` (maks 1 per 60 detik per perangkat) + upsert `rollups_hourly` |
| Telemetry dengan `devs[].on` berubah | `events` (`turned_on` / `turned_off`), `actor` = `device` bila akibat PIR/jadwal, `user` bila dari perintah web |
| `POST /api/nodes/:id/cmd` selesai (`ack`/`timeout`) | `events` (`cmd`, `data` = hasil) |
| `PUT /api/nodes/:id/config` | tidak perlu: config sumbernya retained di broker |

Upsert agregasi per jam:

```sql
INSERT INTO rollups_hourly (node_id, dev_id, hour_ts, kwh, sum_w, samples, max_w, on_seconds)
VALUES (?, ?, ?, ?, ?, 1, ?, ?)
ON DUPLICATE KEY UPDATE
  kwh        = kwh + VALUES(kwh),
  sum_w      = sum_w + VALUES(sum_w),
  samples    = samples + 1,
  max_w      = GREATEST(max_w, VALUES(max_w)),
  on_seconds = on_seconds + VALUES(on_seconds);
```

Firmware lampu saat ini belum mengirim watt. Untuk perangkat tanpa meter:
`kwh = on_seconds × rated_watt / 3 600 000`, dengan `rated_watt` dari tabel `devices`.

## 7. Contoh query halaman Usage (7 hari, offset WIB = 25 200 detik)

```sql
-- total per hari
SELECT DATE(FROM_UNIXTIME(hour_ts + :tz)) AS day, SUM(kwh) AS kwh
FROM rollups_hourly r
JOIN devices d ON d.node_id = r.node_id AND d.dev_id = r.dev_id
WHERE d.kind = 'load' AND r.hour_ts >= :from
GROUP BY day ORDER BY day;

-- rincian per perangkat
SELECT r.node_id, r.dev_id, SUM(r.kwh) AS kwh
FROM rollups_hourly r
WHERE r.hour_ts >= :from
GROUP BY r.node_id, r.dev_id ORDER BY kwh DESC;
```

Beban lain = jumlah kWh perangkat `kind='main'` dikurangi jumlah `kind='load'`, minimal 0.
`FROM_UNIXTIME` mengikuti zona waktu sesi, karena itu pool memaksa `time_zone = '+00:00'` (bagian 4).

## 8. Retensi dan backup

```sql
DELETE FROM readings WHERE ts < UNIX_TIMESTAMP() - (:days * 86400);
```

Jalankan dari backend (timer harian) memakai `RAW_RETENTION_DAYS`. `rollups_hourly` dan `events` disimpan lebih lama.

Backup harian sederhana (jalankan dari cron, simpan di luar `/var/www`):

```bash
sudo mariadb-dump --single-transaction iot_monitor | gzip > /var/backups/iot_monitor-$(date +%F).sql.gz
```
