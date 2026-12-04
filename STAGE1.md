# Stage 1 — MQTT (tanpa Docker, tanpa WebSocket)

Menggantikan Stage 0 (HTTP polling). Endpoint `POST /api/node/poll` dihapus; ESP bicara lewat MQTT.

## Selesai kalau

- `GET /api/health` → `ok: true`, `transport: "mqtt"`, `mqttConnected: true`
- ESP (atau `mosquitto_pub`) mengirim telemetri → node muncul di `GET /api/nodes`
- `POST /api/nodes/:id/cmd` → ESP menjalankan → `ack` → `cmds[].state = "ok"`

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

## Belum dikerjakan (stage berikutnya)

- Simpan riwayat ON/OFF ke SQLite + hitung estimasi kWh (watt lampu × durasi nyala)
- Login user (JWT) menggantikan `API_TOKEN` untuk browser
- Halaman web Vue (saat ini hanya halaman health)
