# Stage 1 — MQTT (broker Docker di VPS, web lewat REST)

Menggantikan Stage 0 (HTTP polling). ESP bicara MQTT; browser hanya REST.

## Selesai kalau

- `GET /api/health` → `ok`, `transport: "mqtt"`, `mqttConnected: true`
- Telemetri ESP/`mosquitto_pub` → node di `GET /api/nodes`
- `POST /api/nodes/:id/cmd` → ack → `cmds[].state = "ok"`
- Web lewat Nginx memanggil `/api/health` dan `/api/nodes`

## Checklist VPS

Sudah terbukti:

- [x] Mosquitto Docker, TLS 8883 publik, 1883/9001 localhost
- [x] Let's Encrypt + ESP uji ke broker (topik uji)

Belum:

- [ ] User `backend` + user per node + ACL di `/opt/mosquitto`
- [ ] Backend `mqttConnected: true`
- [ ] Firmware proyek + cmd/ack end-to-end
- [ ] Nginx `/api/` → 3001 + `web/dist`
- [ ] Hapus `iotadmin`; hook certbot Docker

## Kode sudah diselaraskan dengan README

| File | Status |
|---|---|
| `.env.example` | PORT 3001, HOST 127.0.0.1, MQTT_*, DB_*, LOG_LEVEL |
| `server/src/config.js` | apiToken, mqtt, db, logLevel aman |
| `server/src/index.js` | stage 1 + logger dari config |
| `web/vite.config.js` | proxy `/api` → 3001, tanpa `/ws` |
| `web/src/App.vue` | Stage 1, token sessionStorage, list nodes |
| `deploy/nginx-iot.conf` | domain contoh dewa.nbil.my.id, proxy 3001 |
| `deploy/mosquitto/acl` | backend + iotadmin sementara + pattern |
| `deploy/mosquitto/certbot-deploy-hook.sh` | salin ke `/opt/mosquitto/certs` + `docker restart` |
| `firmware/.../config.example.h` | host dewa.nbil.my.id, INSECURE 0 |
| `firmware/.../main.cpp` | tunggu NTP sebelum TLS; `WiFi.setTxPower(8.5dBm)` |

Masih diabaikan / fase berikut: `iot-monitor/` (salinan lama), `deploy/Caddyfile`, SQLite `schema.sql` → MariaDB di fase 2.

Detail: [`docs/PROTOCOL.md`](docs/PROTOCOL.md), [`docs/DEPLOY.md`](docs/DEPLOY.md), [`docs/DOCKER-SETUP.md`](docs/DOCKER-SETUP.md).
