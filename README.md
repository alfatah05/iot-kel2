# IoT Monitor

Website monitoring & kontrol perangkat IoT (lampu otomatis berbasis ESP32-C3), mobile-first.
Komunikasi ESP ↔ server memakai **MQTT** (Mosquitto di VPS). Tanpa Docker, tanpa WebSocket.

> Status: **Stage 1** — backend MQTT + firmware lampu (PIR + jadwal) siap diuji.
> Lihat [`STAGE1.md`](STAGE1.md), [`docs/PROTOCOL.md`](docs/PROTOCOL.md), [`docs/DEPLOY.md`](docs/DEPLOY.md).

## 1. Tujuan

- Kontrol lampu dari web: nyala/mati manual, kembali ke mode otomatis.
- Mode otomatis: lampu menyala saat ada gerakan **dan** dalam jadwal (mis. malam), diatur dari aplikasi.
- Estimasi pemakaian listrik per hari dari watt lampu × lama nyala (fase berikutnya).
- Modular: menambah ESP baru cukup `NODE_ID` baru + user broker, tanpa ubah kode server.

## 2. Stack

| Lapisan | Pilihan |
|---|---|
| Firmware | ESP32-C3 + PlatformIO (Arduino), PubSubClient, ArduinoJson |
| Broker | Mosquitto (systemd), TLS 8883 untuk ESP, 1883 lokal untuk backend |
| Server | Node.js 22 + Fastify + zod + `mqtt` |
| Database | SQLite (fase berikutnya; saat ini state in-memory + config retained di broker) |
| Frontend | Vue 3 + Vite + Pinia + Router → `web/dist` |
| Reverse proxy | Nginx di host (static + `/api`) |

## 3. Arsitektur

```text
ESP32 --MQTT/TLS :8883--> Mosquitto <--MQTT 127.0.0.1--> Server Node <--REST--> Nginx <-- Browser
```

1. ESP adalah client keluar (tanpa port forwarding).
2. Logika lampu (PIR + jadwal) berjalan **lokal di ESP**; server hanya kirim perintah & jadwal.
3. Satu node = satu ESP (`NODE_ID`), boleh banyak perangkat (`devs[]`). Node auto-register.
4. Browser hanya bicara REST; tidak pernah memegang kredensial MQTT.
5. Perintah dikirim QoS1, dibalas `ack`; jadwal dikirim retained supaya ESP selalu dapat versi terakhir.

## 4. REST API (inti)

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/health` | Health + `transport: mqtt` |
| GET | `/api/nodes` | Semua node + status |
| GET | `/api/nodes/:id` | Detail node |
| POST | `/api/nodes/:id/cmd` | on/off manual atau kembali ke auto |
| PUT | `/api/nodes/:id/config` | Jadwal & durasi tahan setelah gerakan |
| POST | `/api/auth/login`, GET `/api/usage`, `/api/activity` | (fase berikutnya) |

## 5. Keamanan

- ESP: username/password MQTT per node + ACL (`%u`) → tiap ESP hanya menyentuh topiknya sendiri; TLS di 8883.
- Port 1883 hanya `127.0.0.1`; broker `allow_anonymous false`.
- REST: Bearer `API_TOKEN` (perbandingan constant-time); login user (JWT) menyusul.
- Validasi body dengan zod; payload MQTT disanitasi dan dibatasi 4 KB.

## 6. Struktur folder (inti)

```text
iot-kel2/
├── README.md, STAGE1.md, .env.example
├── deploy/nginx-iot.conf, deploy/mosquitto/{iot.conf,acl,certbot-deploy-hook.sh}
├── docs/PROTOCOL.md, DEPLOY.md, DESIGN-SYSTEM.md
├── server/src/
│   ├── index.js, config.js
│   ├── mqtt/{client.js,topics.js}
│   ├── http/nodeRoutes.js
│   ├── services/nodeRegistry.js
│   └── db/schema.sql
├── server/test/                 # node --test
├── web/                         # Vue; build → dist
└── firmware/esp32-node/{platformio.ini,include/config.example.h,src/main.cpp}
```

`docker-compose.yml` dan `server/Dockerfile` tidak dipakai di jalur ini.

## 7. Roadmap

| Fase | Hasil | Selesai kalau |
|---|---|---|
| **1** | MQTT end-to-end: ESP ↔ broker ↔ server, perintah + ack, jadwal | Toggle via API menyalakan relay; node baru muncul otomatis |
| **2** | SQLite: riwayat ON/OFF, estimasi kWh harian | Angka kWh per hari benar terhadap log |
| **3** | Login user + dashboard Vue dengan polling `/api/nodes` | Kontrol & status dari HP |
| **4** | Halaman Usage/Activity, jadwal dari UI | Grafik 7/30 hari |
| **5** | PWA, polish, retention | Installable |

## Keputusan yang sudah diganti

| Dulu | Sekarang |
|---|---|
| WebSocket `/ws/node` | HTTP polling (Stage 0) → **MQTT** (Stage 1) |
| Caddy/Docker | Nginx + systemd di host |
| Token tunggal untuk semua ESP | Kredensial MQTT per node + ACL |
