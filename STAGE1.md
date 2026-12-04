# Stage 1 — MQTT (broker Docker di VPS, web lewat REST)

Menggantikan Stage 0 (HTTP polling). Endpoint `POST /api/node/poll` dihapus; ESP bicara lewat MQTT.
Broker sudah berjalan di VPS (`dewa.nbil.my.id:8883`, Mosquitto 2 di Docker). Dokumen ini mencatat apa yang
sudah terbukti, apa yang tinggal diuji, dan apa yang di kode/konfigurasi **masih belum cocok** dengan server.

## Selesai kalau

- `GET /api/health` → `ok: true`, `transport: "mqtt"`, `mqttConnected: true`
- ESP (atau `mosquitto_pub`) mengirim telemetri → node muncul di `GET /api/nodes`
- `POST /api/nodes/:id/cmd` → ESP menjalankan → `ack` → `cmds[].state = "ok"`
- Web (build `web/dist` lewat Nginx) bisa memanggil `/api/health` dan `/api/nodes`

## Checklist

Sudah terbukti (laporan instalasi 4 Desember 2026):

- [x] Mosquitto 2 berjalan di Docker, port 8883 (TLS) terbuka, 1883 dan 9001 hanya `127.0.0.1`
- [x] Sertifikat Let's Encrypt terverifikasi (`openssl s_client` → `Verify return code: 0`)
- [x] `mosquitto_pub`/`mosquitto_sub` lewat domain publik dengan user/password
- [x] ESP32-C3 terhubung WiFi, TLS ke broker, dan publish data (sketsa uji, topik `test/esp32c3`)

Belum diuji / belum dikerjakan:

- [ ] User broker `backend` dibuat dan ACL pola node diterapkan ([`docs/DOCKER-SETUP.md`](docs/DOCKER-SETUP.md))
- [ ] Backend jalan dan `mqttConnected: true`
- [ ] Firmware proyek (`firmware/esp32-node`) jalan dengan `NODE_ID` = user broker, node muncul di `/api/nodes`
- [ ] Perintah `cmd` → `ack` dari API ke relay
- [ ] Nginx: `/api/` ke `127.0.0.1:3001` dan `web/dist` di domain
- [ ] Web memanggil `/api/health` dan `/api/nodes` lewat domain
- [ ] Database MariaDB dibuat dan backend terhubung (fase 2, [`docs/DATABASE.md`](docs/DATABASE.md))
- [ ] Hook perpanjangan sertifikat untuk salinan di `/opt/mosquitto/certs/`
- [ ] Hapus akun uji `iotadmin` (`readwrite #`)

## Yang berubah dari Stage 0

| Stage 0 | Stage 1 |
|---|---|
| ESP `POST /api/node/poll` tiap 10 detik | ESP publish ke broker; perintah di-push instan |
| Satu node `default` | Banyak node, auto-register dari topik |
| Token tunggal `NODE_TOKEN` untuk ESP | Username/password MQTT per node + ACL |
| `NODE_TOKEN` untuk REST | `API_TOKEN` (NODE_TOKEN lama masih terbaca sebagai cadangan) |
| `/api/node/cmd`, `/api/node/status` | `/api/nodes`, `/api/nodes/:id`, `/api/nodes/:id/cmd`, `/api/nodes/:id/config` |
| Firmware kosong | `firmware/esp32-node/src/main.cpp` (lampu PIR + jadwal, ESP32-C3) |

Detail protokol: [`docs/PROTOCOL.md`](docs/PROTOCOL.md). Deploy: [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Selisih kode/konfigurasi vs server (belum diubah, hanya dokumentasi yang disesuaikan)

Semua dokumen `.md` sudah mengikuti server. File berikut **belum**, dan perlu diubah saat mulai build:

| File | Masalah | Perubahan yang diperlukan |
|---|---|---|
| `.env` (ikut terkirim di zip) | Masih format Stage 0: `NODE_TOKEN`, `DOMAIN` untuk Caddy, tanpa `MQTT_*`. Berisi `JWT_SECRET` | Ganti dengan `.env` baru dari `.env.example` (nilai di [`docs/DEPLOY.md`](docs/DEPLOY.md)). Jangan di-commit |
| `.env.example` | `DOMAIN` contoh, `PORT=3000`, `HOST=0.0.0.0`, tanpa `DB_*` | `DOMAIN=dewa.nbil.my.id`, `PORT=3001`, `HOST=127.0.0.1`, tambah `DB_*` |
| `server/src/config.js` | Tidak ada konfigurasi database | Tambah blok `db` (host, port, name, user, pass, pool) |
| `server/package.json` | Tidak ada driver database | Tambah `mysql2` (fase 2) |
| `server/src/db/schema.sql` | SQLite, dan desainnya masih WebSocket (`token_hash`, "satu node = satu koneksi WebSocket"); `devices.id` global padahal id perangkat hanya unik per node | Ganti dengan skema MariaDB di [`docs/DATABASE.md`](docs/DATABASE.md) |
| `web/vite.config.js` | Proxy `/api` ke `127.0.0.1:3000` dan `/ws` | Arahkan ke `127.0.0.1:3001`; hapus `/ws` sampai backend punya WebSocket |
| `web/src/App.vue` | Teks "Stage 0" dan "lewat Caddy"; hanya memanggil `/api/health` | Sesuaikan teks; tambah pemanggilan `/api/nodes` dengan token |
| `deploy/nginx-iot.conf` | `server_name iot.example.com`, komentar "HTTP polling" | Gabungkan ke server block HTTPS `dewa.nbil.my.id` yang sudah ada (contoh di DEPLOY.md) |
| `deploy/mosquitto/iot.conf` | Versi systemd (`/etc/mosquitto/...`, `cafile chain.pem`, listener `127.0.0.1`) | Tidak dipakai; config yang berlaku ada di `/opt/mosquitto/config/mosquitto.conf` |
| `deploy/mosquitto/acl` | Hanya `backend` + pola node | Salin ke `/opt/mosquitto/config/acl` dan tambahkan `iotadmin` sementara |
| `deploy/mosquitto/certbot-deploy-hook.sh` | `systemctl restart mosquitto`, tujuan `/etc/mosquitto/certs` | Ganti dengan hook Docker di [`docs/DOCKER-SETUP.md`](docs/DOCKER-SETUP.md) |
| `deploy/Caddyfile`, `docker-compose.yml`, `server/Dockerfile` | Tidak dipakai | Boleh dihapus |
| `iot-monitor/` (folder bersarang) | Salinan lama dari rancangan WebSocket | Abaikan atau hapus |
| `firmware/esp32-node/include/config.example.h` | `MQTT_HOST` contoh; `MQTT_INSECURE 1` sebagai default | `MQTT_HOST "dewa.nbil.my.id"`, `MQTT_INSECURE 0`, isi `MQTT_CA_CERT` dengan ISRG Root X1 (yang sudah terbukti di sketsa uji) |
| `firmware/esp32-node/src/main.cpp` | (1) `connectMqtt()` dipanggil segera setelah WiFi, padahal NTP belum tentu sinkron; dengan verifikasi sertifikat, TLS gagal bila jam belum benar. (2) Tidak ada `WiFi.setTxPower(...)` | (1) Tunggu `time(nullptr) > 1700000000` sebelum konek MQTT. (2) Untuk ESP32-C3 Super Mini tambahkan `WiFi.setTxPower(WIFI_POWER_8_5dBm)` setelah `WiFi.begin(...)` (itu yang membuat WiFi tersambung di sketsa uji) |

## Belum dikerjakan (stage berikutnya)

- Simpan riwayat ON/OFF ke MariaDB + hitung estimasi kWh (watt lampu × durasi nyala)
- Login user (JWT) menggantikan `API_TOKEN` untuk browser
- Halaman web Vue (saat ini hanya halaman health)
- Push realtime lewat WebSocket dari backend
