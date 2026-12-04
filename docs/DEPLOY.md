# Deploy — Node + Mosquitto (Docker) + MariaDB + Nginx

Server: Ubuntu 24.04 VPS, domain `dewa.nbil.my.id`. Jalur default:

- **Mosquitto** sudah berjalan di Docker (`/opt/mosquitto`) → detail di [DOCKER-SETUP.md](./DOCKER-SETUP.md)
- **Backend Node** dan **Nginx** langsung di host (systemd)
- **MariaDB** sudah terpasang di host → detail di [DATABASE.md](./DATABASE.md)

```text
Browser --> Nginx :443 --+-- /      --> web/dist (static)
                         +-- /api/* --> 127.0.0.1:3001 (Node / Fastify)
                                               |                \
                                               | MQTT 127.0.0.1:1883   | SQL 127.0.0.1:3306
                                               v                       v
ESP32 --MQTT/TLS :8883-------------------> Mosquitto (Docker)       MariaDB
```

Urutan pengerjaan: 1 kode & env → 2 user broker + ACL → 3 database → 4 backend → 5 Nginx → 6 web → 7 firmware → 8 tes.

---

## 0. Yang sudah ada di VPS

| Komponen | Status |
|---|---|
| Docker + Mosquitto 2, TLS 8883 | Berjalan, sudah diuji dari VPS dan dari ESP32-C3 |
| Sertifikat Let's Encrypt `dewa.nbil.my.id` | Aktif (sampai 3 Maret 2027) |
| UFW | 22, 80, 443, 8883 |
| Nginx 1.24 | Terpasang, sudah ada HTTPS untuk domain ini |
| MariaDB | Terpasang, belum dipakai proyek ini |
| `mosquitto-clients` | Terpasang |

Yang **tidak perlu** dilakukan lagi: `apt install mosquitto` (broker sudah di Docker), membuka port 1883/9001.

## 1. Kode & env

```bash
cd /var/www/iot-kel2
git pull origin main
mkdir -p web/dist
cp -n .env.example .env
nano .env
```

Isi `.env` (ganti semua nilai dalam `< >`):

```ini
DOMAIN=dewa.nbil.my.id

# Server. Isi PORT/HOST di sini: EnvironmentFile systemd menimpa Environment= di unit.
PORT=3001
HOST=127.0.0.1

# REST API. Buat dengan: openssl rand -hex 24
API_TOKEN=<token-acak>

# Broker (Mosquitto di Docker, port 1883 hanya lokal)
MQTT_URL=mqtt://127.0.0.1:1883
MQTT_USER=backend
MQTT_PASS=<password-user-backend>
MQTT_BASE_TOPIC=iot

# MariaDB (dipakai mulai fase 2)
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=iot_monitor
DB_USER=iot_app
DB_PASS=<password-db>
DB_POOL=5

# Buat dengan: openssl rand -hex 32
JWT_SECRET=<string-acak-panjang>

TZ_OFFSET_MINUTES=420
OFFLINE_AFTER_S=45
CMD_TIMEOUT_MS=5000
RAW_RETENTION_DAYS=7
DEFAULT_TARIFF_PER_KWH=1444.7
LOG_LEVEL=info
```

`OFFLINE_AFTER_S` harus lebih dari 2× `TELEMETRY_INTERVAL_MS` di firmware (15 detik → 45 detik sudah aman).
Variabel `DB_*` baru dibaca kode setelah fase 2 dikerjakan ([STAGE1.md](../STAGE1.md)).

## 2. User broker dan ACL

Lihat bagian "Menambah user" dan "ACL" di [DOCKER-SETUP.md](./DOCKER-SETUP.md). Ringkasnya:

```bash
cd /opt/mosquitto
sudo docker exec -it mosquitto mosquitto_passwd /mosquitto/config/passwd backend   # tanpa -c
sudo docker exec -it mosquitto mosquitto_passwd /mosquitto/config/passwd lampu1    # = NODE_ID
sudo nano /opt/mosquitto/config/acl
sudo docker kill -s HUP mosquitto
```

Tes jalur backend (lokal, tanpa TLS):

```bash
mosquitto_sub -h 127.0.0.1 -p 1883 -u backend -P 'PASSWORD_BACKEND' -t 'iot/#' -v &
mosquitto_pub -h 127.0.0.1 -p 1883 -u backend -P 'PASSWORD_BACKEND' -t 'iot/lampu1/cmd' -m '{"x":1}'
```

## 3. Database

Buat database dan user MariaDB sesuai [DATABASE.md](./DATABASE.md). Jangan memakai user `root` untuk aplikasi.
Port 3306 tidak dibuka di UFW dan harus hanya listen di `127.0.0.1`:

```bash
sudo ss -tlnp | grep 3306        # harus 127.0.0.1:3306
```

## 4. Backend

Node.js **22+**.

```bash
cd /var/www/iot-kel2/server
npm install --omit=dev
npm test            # tes logika, tanpa broker

set -a && source ../.env && set +a
node src/index.js
curl -s http://127.0.0.1:3001/api/health
# harus ada "transport":"mqtt" dan "mqttConnected":true
```

Kalau `mqttConnected` tetap `false`: cek log backend dan `sudo docker logs mosquitto`
(user/password `backend` salah, atau belum ada di `passwd`, atau ACL belum di-reload).

### systemd

`/etc/systemd/system/iot-kel2.service`:

```ini
[Unit]
Description=IoT Monitor API
After=network.target docker.service mariadb.service
Wants=docker.service mariadb.service

[Service]
Type=simple
User=nabil
WorkingDirectory=/var/www/iot-kel2/server
EnvironmentFile=/var/www/iot-kel2/.env
ExecStart=/usr/bin/node src/index.js
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now iot-kel2
sudo journalctl -u iot-kel2 -f
```

Backend memuat ulang config node dari broker (retained) saat start, jadi tetap berfungsi walau database belum dipakai.

## 5. Nginx

Domain `dewa.nbil.my.id` sudah punya server block HTTPS. **Periksa dulu agar tidak bentrok** dengan situs yang ada:

```bash
sudo nginx -T | grep -n -E "server_name|listen|location"
```

Jika server block itu belum melayani situs lain, tambahkan di dalam block `listen 443 ssl`:

```nginx
    root /var/www/iot-kel2/web/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # Fase 4 (push realtime dari backend, bukan dari broker). Belum diaktifkan.
    # location /ws/ {
    #     proxy_pass http://127.0.0.1:3001;
    #     proxy_http_version 1.1;
    #     proxy_set_header Upgrade $http_upgrade;
    #     proxy_set_header Connection "upgrade";
    #     proxy_set_header Host $host;
    #     proxy_read_timeout 3600s;
    # }

    location / {
        try_files $uri $uri/ /index.html;
    }
```

Jika domain itu sudah dipakai situs lain, pilih salah satu: taruh dashboard di subdomain baru (mis. `iot.nbil.my.id`,
perlu DNS + `sudo certbot --nginx -d <subdomain>`), atau di sub-path. Subdomain baru tidak mempengaruhi ESP, karena ESP
tetap menyambung ke `dewa.nbil.my.id:8883`, yang hostname-nya cocok dengan sertifikat broker.

```bash
sudo nginx -t && sudo systemctl reload nginx
```

Tidak ada konfigurasi `/mqtt` (WSS ke broker) di jalur ini. Alasannya ada di [README.md](../README.md) bagian 4.

## 6. Web

`web/dist` bisa dibangun di laptop lalu di-upload, supaya RAM VPS (±2 GB, berbagi dengan MariaDB) tidak terpakai build:

```bash
# di laptop
cd web && npm install && npm run build
rsync -av dist/ nabil@dewa.nbil.my.id:/var/www/iot-kel2/web/dist/
```

Web memanggil `/api/...` pada origin yang sama. Tidak ada URL server atau kredensial broker di kode web.
Token API untuk uji dimasukkan lewat kolom input dan disimpan di `sessionStorage`, bukan ditanam di bundle.

## 7. Firmware node

Salin `include/config.example.h` menjadi `config.h` dan isi:

| Define | Nilai |
|---|---|
| `WIFI_SSID`, `WIFI_PASS` | WiFi 2.4 GHz (ESP32-C3 tidak mendukung 5 GHz) |
| `NODE_ID` | mis. `lampu1`; sama dengan user di `passwd` dan nama pada pola ACL |
| `MQTT_HOST` | `dewa.nbil.my.id` |
| `MQTT_PORT` | `8883` |
| `MQTT_USE_TLS` | `1` |
| `MQTT_INSECURE` | `0` |
| `MQTT_CA_CERT` | PEM ISRG Root X1 (salin dari sketsa uji yang sudah berhasil) |
| `MQTT_PASS` | password user node di broker |
| `MQTT_BASE_TOPIC` | `iot` |

Dua penyesuaian di `main.cpp` yang masih perlu dikerjakan (lihat [STAGE1.md](../STAGE1.md)): tunggu NTP sebelum
konek TLS, dan `WiFi.setTxPower(WIFI_POWER_8_5dBm)` untuk ESP32-C3 Super Mini.

## 8. Tes ujung ke ujung

### 8a. Tanpa ESP (pura-pura jadi node `lampu1`, jalankan di VPS)

```bash
mosquitto_pub -h 127.0.0.1 -u backend -P 'PASSWORD_BACKEND' -t iot/lampu1/status -r -m online
mosquitto_pub -h 127.0.0.1 -u backend -P 'PASSWORD_BACKEND' -t iot/lampu1/telemetry \
  -m '{"fw":"test","mode":"auto","devs":[{"id":"lampu","on":false}]}'

curl -s -H "Authorization: Bearer $API_TOKEN" http://127.0.0.1:3001/api/nodes
curl -s -X POST -H "Authorization: Bearer $API_TOKEN" -H 'Content-Type: application/json' \
  -d '{"dev":"lampu","action":"set","on":true}' http://127.0.0.1:3001/api/nodes/lampu1/cmd
```

Lalu lewat Nginx (dari mana saja): `curl -s https://dewa.nbil.my.id/api/health`.

### 8b. Dengan ESP

1. Nyalakan ESP; serial menampilkan `mqtt terhubung`.
2. `curl -H "Authorization: Bearer $API_TOKEN" https://dewa.nbil.my.id/api/nodes` → `lampu1` muncul, `online: true`.
3. `POST /api/nodes/lampu1/cmd` → relay berubah, `GET /api/nodes/lampu1` menunjukkan `cmds[].state = "ok"`.
4. Cabut daya ESP → dalam beberapa puluh detik status menjadi offline (Last Will).

### 8c. Tes ACL

Login sebagai `lampu1` lalu publish ke `iot/lampu2/telemetry`. Pesan harus diabaikan broker: `lampu2` tidak
boleh muncul di `/api/nodes`.

## 9. Firewall

```bash
sudo ufw status
# yang diizinkan: 22, 80, 443, 8883
# TIDAK dibuka: 1883, 9001, 3001, 3306
sudo ss -tlnp | grep -E ':1883|:9001|:3001|:3306'   # semuanya harus 127.0.0.1
```

Kalau VPS punya firewall di panel provider, port 8883 harus terbuka di sana juga (sudah terbukti bisa diakses publik).

## 10. Perintah rutin

```bash
sudo docker ps                              # status container broker
sudo docker logs -f mosquitto               # log broker
cd /opt/mosquitto && sudo docker compose restart
sudo journalctl -u iot-kel2 -f              # log backend
sudo systemctl status mariadb
```

## Ringkas

1. `git pull` + `.env` (API_TOKEN, MQTT_PASS, DB_*) + `web/dist`
2. User `backend` + user per node + ACL di `/opt/mosquitto/config`, lalu `docker kill -s HUP mosquitto`
3. Database + user MariaDB (fase 2)
4. `cd server && npm install --omit=dev && npm test`, lalu systemd `iot-kel2`
5. Tambahkan `/api/` dan root `web/dist` ke server block Nginx HTTPS yang ada
6. Isi `config.h` firmware (host, TLS, Root CA, `NODE_ID`) dan tes ujung ke ujung
7. Pasang hook sertifikat, hapus akun `iotadmin`
