# IoT Monitor

Website monitoring penggunaan listrik dan perangkat IoT (lampu, smart plug, kipas, sensor) berbasis ESP32.
Mobile-first, PWA. Komunikasi ESP ↔ server memakai **HTTP polling** (bukan WebSocket).

> Kode Stage 0 sudah ada: server poll endpoint, deploy Nginx + Docker (server saja).
> Lihat [`STAGE0.md`](STAGE0.md) dan [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Daftar isi

1. [Tujuan dan batasan](#1-tujuan-dan-batasan)
2. [Stack](#2-stack)
3. [Arsitektur](#3-arsitektur)
4. [Komponen dan tanggung jawab](#4-komponen-dan-tanggung-jawab)
5. [Alur data](#5-alur-data)
6. [Model data](#6-model-data)
7. [REST API](#7-rest-api)
8. [Keamanan](#8-keamanan)
9. [Deployment](#9-deployment)
10. [Struktur folder](#10-struktur-folder)
11. [Pemetaan halaman UI ke data](#11-pemetaan-halaman-ui-ke-data)
12. [Roadmap](#12-roadmap)

Dokumen pendamping:
- [`docs/PROTOCOL.md`](docs/PROTOCOL.md) — protokol HTTP polling
- [`docs/DEPLOY.md`](docs/DEPLOY.md) — deploy VPS (Nginx + Docker server)
- [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md) — sistem desain UI

---

## 1. Tujuan dan batasan

**Tujuan**

- Melihat penggunaan listrik secara live (daya, tegangan, arus) dan historis (hari / 7 hari / 30 hari).
- Mengontrol perangkat IoT (nyala/mati) dari HP.
- Penggunaan per perangkat + total rumah.
- Log aktivitas.

**Batasan**

| Batasan | Dampak |
|---|---|
| Komunikasi ESP ↔ server = **HTTP polling** | Cukup REST + Nginx; tidak perlu WebSocket di reverse proxy |
| VPS sering **shared + Nginx sudah ada** | Caddy di Docker tidak dipakai; API di `127.0.0.1:3000` |
| Server **~2 GB RAM** | SQLite, satu proses Node, tanpa broker |
| Mobile-first, gelap, glass | Lihat design system |

**Di luar cakupan awal:** multi-tenant besar, app native, OTA firmware, asisten suara.

Latency kontrol perangkat ≈ 0 … interval poll (default 10 detik).

---

## 2. Stack

| Lapisan | Pilihan | Catatan |
|---|---|---|
| Firmware | ESP32 + PlatformIO | HTTPClient + ArduinoJson + PZEM |
| Server | Node.js 22 + **Fastify** + **zod** | Tanpa `@fastify/websocket` |
| Database | **SQLite** (nanti `better-sqlite3`, WAL) | Stage 0 masih in-memory untuk presence/cmd queue |
| Auth node | `Authorization: Bearer <NODE_TOKEN>` | Stage 0: satu token global; nanti per-node di DB |
| Auth user | Cookie JWT (fase berikutnya) | |
| Frontend | Vue 3 + Vite + Pinia + Router, PWA | Build → `web/dist` |
| Reverse proxy | **Nginx** (di host) | Static + proxy `/api` |
| Proses API | Docker Compose **hanya service `server`** | Port `127.0.0.1:3000` |

---

## 3. Arsitektur

```text
  ESP32  --HTTPS POST /api/node/poll-->  Nginx  -->  Node server :3000
  Browser --HTTPS static + /api/*------>  Nginx  -+->  web/dist
                                                  +->  Node server :3000
```

**Prinsip**

1. ESP adalah client keluar (tidak perlu port forwarding).
2. Browser tidak bicara langsung ke ESP.
3. Satu node (ESP) boleh banyak device; Stage 0 memakai node id `default`.
4. Server sumber kebenaran status; perintah diantrikan dan dijemput saat poll.
5. Agregasi usage (fase berikutnya) saat data masuk, bukan cron berat.

---

## 4. Komponen (Stage 0+)

### Server

| Modul | Tanggung jawab |
|---|---|
| `http/nodeRoutes.js` | `POST /api/node/poll`, `/cmd`, `GET /status` |
| `services/nodeRegistry.js` | lastSeen, antrian cmd (in-memory Stage 0) |
| `config.js` | env: `NODE_TOKEN`, interval, offline threshold |
| `index.js` | Fastify + health |

Nanti: `services/ingest.js`, DB repos, auth user routes.

### Web

Views Dashboard / Usage / Activity / Settings; data live dari REST poll atau refresh berkala (bukan WS).

### Firmware

Loop: baca meter → `POST /api/node/poll` → jalankan `cmds` → kirim `acks` di poll berikutnya.

---

## 5. Alur data

### Telemetri + perintah (polling)

```text
ESP                Server
 |-- POST /api/node/poll {devs, acks?} -->|
 |<-- { now, interval, cmds } -----------|
 |  jalankan cmds                        |
 |-- poll berikutnya + acks ------------>|
```

Detail field: [`docs/PROTOCOL.md`](docs/PROTOCOL.md).

### Presence

Online jika poll terakhir &lt; `OFFLINE_AFTER_S` (default 45s).

---

## 6. Model data

Skema SQL: [`server/src/db/schema.sql`](server/src/db/schema.sql).
Stage 0 belum menulis SQLite; presence/cmd masih memori proses.

---

## 7. REST API (inti)

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/health` | Health + `transport: http-poll` |
| POST | `/api/node/poll` | Telemetri ESP + ambil `cmds` |
| POST | `/api/node/cmd` | Antrikan on/off |
| GET | `/api/node/status` | Debug online |
| POST | `/api/auth/login` | (fase berikutnya) |
| GET | `/api/usage` | (fase berikutnya) |
| GET | `/api/activity` | (fase berikutnya) |

---

## 8. Keamanan

- HTTPS di Nginx (Let's Encrypt / certbot).
- Token node di header Bearer; ganti default `NODE_TOKEN`.
- Validasi body dengan zod; payload kecil.
- Nanti: hash token per-node di DB, sesi user httpOnly, rate limit.

---

## 9. Deployment

Panduan lengkap: **[`docs/DEPLOY.md`](docs/DEPLOY.md)**.

Ringkas:

```bash
cd /var/www/iot-kel2
git pull
docker compose down --remove-orphans   # buang Caddy/WS lama jika ada
docker compose up -d --build           # hanya server → 127.0.0.1:3000
# Nginx: deploy/nginx-iot.conf → sites-enabled + certbot
```

Caddy di Docker **tidak** dipakai di VPS shared.

---

## 10. Struktur folder (inti)

```text
iot-kel2/
├── README.md, STAGE0.md, .env.example
├── docker-compose.yml          # server saja
├── deploy/nginx-iot.conf
├── docs/PROTOCOL.md, DEPLOY.md, DESIGN-SYSTEM.md
├── server/src/
│   ├── index.js, config.js
│   ├── http/nodeRoutes.js
│   ├── services/nodeRegistry.js
│   └── db/schema.sql
├── web/                        # Vue; build → dist
└── firmware/esp32-node/
```

---

## 11. Pemetaan halaman UI

| Halaman | Sumber data (rencana) |
|---|---|
| Dashboard | REST status/devices + poll refresh / usage day |
| Usage | REST `/api/usage` |
| Activity | REST `/api/activity` |
| Settings | REST settings, devices, nodes |

Prototipe UI: `desain_dashboard.html` / `docs/reference/`.

---

## 12. Roadmap

| Fase | Hasil | Selesai kalau |
|---|---|---|
| **0** | Server Fastify + `POST /api/node/poll`, health, deploy Nginx + Docker server | `GET /api/health` ok; poll dengan Bearer mengembalikan `interval` + `cmds` |
| **1** | ESP32 poll telemetri nyata; server simpan (SQLite); dashboard tampilkan angka | Watt di UI mengikuti beban nyata |
| **2** | Perintah on/off lewat antrian poll + ack | Toggle di UI mengubah relay; gagal/timeout ditangani |
| **3** | Agregasi, halaman Usage data real | Grafik 7/30 hari dari rollup |
| **4** | Auth user, multi-node token di DB, Activity | Login aman; beberapa ESP |
| **5** | PWA, polish UI, retention | Installable; raw data terpangkas |

**Stage 0 saat ini:** endpoint poll + registry in-memory + compose tanpa Caddy. Belum firmware & DB ingest.

---

## Keputusan yang sudah diganti

| Dulu | Sekarang |
|---|---|
| WebSocket `/ws/node` | HTTP `POST /api/node/poll` |
| Caddy di Docker (80/443) | Nginx di host + proxy `/api` |
| `@fastify/websocket` | Dihapus dari dependencies Stage 0 |

Kalau nanti butuh kontrol &lt;1 detik, WebSocket bisa ditambah lagi tanpa membuang polling.
