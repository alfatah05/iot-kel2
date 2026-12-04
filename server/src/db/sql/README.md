# Database (MariaDB)

## Instalasi dari nol (VPS)

```bash
# 1) (Opsional) edit password di 00_create_database.sql lalu:
sudo mariadb < server/src/db/sql/00_create_database.sql

# 2) Skema
sudo mariadb iot_monitor < server/src/db/sql/01_schema.sql

# 3) Opsional seed
sudo mariadb iot_monitor < server/src/db/sql/02_seed_dev.sql

# 4) .env
# DB_HOST=127.0.0.1
# DB_NAME=iot_monitor
# DB_USER=iot_app
# DB_PASS=ganti-password-db   # sama dengan 00_create_database.sql

# 5) Restart backend
cd /var/www/iot-kel2/server && npm install && sudo systemctl restart iot-monitor
```

Tes:

```bash
mariadb -h 127.0.0.1 -u iot_app -p iot_monitor -e "SHOW TABLES;"
curl -s http://127.0.0.1:3001/api/health   # dbConnected: true
```

## Tabel

| Tabel | Fungsi |
|-------|--------|
| `users` | Login dashboard |
| `homes` / `home_members` | Multi-rumah |
| `nodes` | ESP (`NODE_ID`) |
| `devices` | Perangkat di node |
| `telemetry_samples` | Sampel mentah |
| `telemetry_hourly` | Agregat kWh / jam |
| `activity_log` | Feed Aktivitas |
| `command_log` | Audit perintah |
| `user_settings` | Tarif & target |
| `schema_migrations` | Versi skema |

Waktu disimpan sebagai **epoch detik UTC**.
