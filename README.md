# IoT Monitor

Website monitoring & kontrol perangkat IoT (lampu otomatis berbasis ESP32-C3), mobile-first.

- **ESP ↔ server:** MQTT over TLS ke Mosquitto (Docker) di VPS, domain `dewa.nbil.my.id`, port 8883.
- **Web ↔ server:** REST (`/api`) ke backend Node lewat Nginx. Browser tidak pernah bicara MQTT.
- **Data:** MariaDB yang sudah terpasang di VPS.

> Status: **Stage 1**. Jalur ESP32-C3 → broker (TLS 8883, user/password) sudah terbukti berjalan di VPS
> dengan sketsa uji (topik `test/esp32c3`). Yang belum diuji: backend Node ↔ broker, web ↔ backend,
> firmware proyek (`main.cpp`) dan database.
>
> Panduan: [`STAGE1.md`](STAGE1.md) (checklist + daftar kode yang perlu disesuaikan),
> [`docs/DEPLOY.md`](docs/DEPLOY.md), [`docs/DOCKER-SETUP.md`](docs/DOCKER-SETUP.md) (broker),
> [`docs/DATABASE.md`](docs/DATABASE.md), [`docs/PROTOCOL.md`](docs/PROTOCOL.md).

## 1. Tujuan

- Kontrol lampu dari web: nyala/mati manual, kembali ke mode otomatis.
- Mode otomatis: lampu menyala saat ada gerakan **dan** dalam jadwal (mis. malam), diatur dari aplikasi.
- Estimasi pemakaian listrik per hari dari watt lampu × lama nyala (fase berikutnya).
- Modular: menambah ESP baru cukup `NODE_ID` baru + user broker, tanpa ubah kode server.

## 2. Stack dan lokasi di VPS

| Lapisan | Pilihan | Lokasi / catatan |
|---|---|---|
| Firmware | ESP32-C3 + PlatformIO (Arduino), PubSubClient, ArduinoJson | |
| Broker | Mosquitto 2 **di Docker** (`eclipse-mosquitto:2`) | `/opt/mosquitto/` |
| Server | Node.js 22 + Fastify + zod + `mqtt`, dijalankan systemd **di host** | `/var/www/iot-kel2/server` |
| Database | **MariaDB** (sudah terpasang, sebelumnya belum dipakai) | `127.0.0.1:3306` |
| Frontend | Vue 3 + Vite + Pinia + Router → `web/dist` | dilayani Nginx |
| Reverse proxy | Nginx + Let's Encrypt | domain `dewa.nbil.my.id` |

VPS: Ubuntu 24.04, RAM sekitar 2.2 GiB, UFW aktif (22, 80, 443, 8883).

## 3. Arsitektur

```text
                        ┌────────────── VPS dewa.nbil.my.id ──────────────┐
ESP32-C3 ──MQTT/TLS──►  │ :8883  Mosquitto (Docker)                       │
         (publik)       │          ▲                                      │
                        │          │ MQTT 127.0.0.1:1883                  │
                        │   Backend Node (systemd, 127.0.0.1:3001)        │
                        │          │ SQL 127.0.0.1:3306                   │
                        │       MariaDB                                   │
Browser ──HTTPS :443──► │ Nginx ── /     → web/dist (static)              │
                        │       └─ /api/ → 127.0.0.1:3001                 │
                        └─────────────────────────────────────────────────┘
```

| Port | Fungsi | Akses |
|---|---|---|
| 443 / 80 | Nginx: web + `/api` | publik |
| 8883 | MQTT TLS untuk ESP | publik |
| 1883 | MQTT tanpa TLS untuk backend | hanya `127.0.0.1` |
| 9001 | MQTT WebSocket (sudah ada di broker) | hanya `127.0.0.1`, **tidak dipakai** di Stage 1 |
| 3001 | API Node | hanya `127.0.0.1` |
| 3306 | MariaDB | hanya `127.0.0.1` |

Prinsip:

1. ESP adalah client keluar (tanpa port forwarding).
2. Logika lampu (PIR + jadwal) berjalan **lokal di ESP**; server hanya kirim perintah & jadwal.
3. Satu node = satu ESP (`NODE_ID`), boleh banyak perangkat (`devs[]`). Node auto-register.
4. Browser hanya bicara REST ke backend; tidak memegang kredensial broker.
5. Perintah dikirim QoS1, dibalas `ack`; jadwal dikirim retained supaya ESP selalu dapat versi terakhir.
6. Hanya backend yang menyentuh database. Broker dan browser tidak.

## 4. Cara web tersambung ke server

| Hal | Cara |
|---|---|
| Alamat API | Same-origin: web memanggil `/api/...` (tanpa URL absolut, tanpa CORS). Nginx meneruskan ke `127.0.0.1:3001`. |
| Mode dev | `npm run dev` di `web/`; proxy Vite `/api` → `http://127.0.0.1:3001` (lihat [`STAGE1.md`](STAGE1.md): nilai di `vite.config.js` masih 3000). |
| Autentikasi | Sementara `Authorization: Bearer <API_TOKEN>`. Token **tidak boleh ditanam** di bundle web. Untuk uji, simpan di `sessionStorage` lewat kolom input. Login user (JWT) di fase 3. |
| Data live | Fase 3: polling `GET /api/nodes` tiap ±5 detik (telemetri ESP masuk tiap 15 detik). Fase 4+: push lewat WebSocket **dari backend** (`/ws/`), bukan dari broker. |
| Perintah | `POST /api/nodes/:id/cmd` → backend publish ke broker → status `pending → ok/failed/timeout` dibaca dari `GET /api/nodes/:id`. |

**WSS langsung browser → broker (`wss://dewa.nbil.my.id/mqtt` → port 9001) sengaja ditunda.**
Alasannya: kredensial broker akan terlihat di browser, dan pelacakan ack/validasi perintah ada di backend.
Listener 9001 tetap hanya lokal. Kalau suatu saat dipakai, syaratnya: login per user, akun broker khusus dashboard
dengan ACL read-only pada `iot/+/telemetry|status|ack`, dan perintah tetap lewat REST.

## 5. REST API (inti)

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/health` | Health + `transport: mqtt` + `mqttConnected` |
| GET | `/api/nodes` | Semua node + status |
| GET | `/api/nodes/:id` | Detail node |
| POST | `/api/nodes/:id/cmd` | on/off manual atau kembali ke auto |
| PUT | `/api/nodes/:id/config` | Jadwal & durasi tahan setelah gerakan |
| POST | `/api/auth/login`, GET `/api/usage`, `/api/activity` | (fase berikutnya) |

`/api/health` tidak butuh token; semua `/api/nodes*` butuh Bearer token.

## 6. Database

MariaDB di VPS yang sama, diakses backend lewat `127.0.0.1:3306` dengan user khusus (`iot_app`).
Saat ini backend masih menyimpan state di memori dan config retained di broker; database dipakai mulai fase 2
(riwayat ON/OFF, kWh harian, log aktivitas). Rancangan lengkap, perintah pembuatan DB/user, variabel `.env`,
dan skema ada di [`docs/DATABASE.md`](docs/DATABASE.md).

## 7. Keamanan

- ESP: username/password MQTT per node + ACL (`%u`) → tiap ESP hanya menyentuh topiknya sendiri; TLS 1.2+ di 8883; sertifikat server diverifikasi dengan Root CA (ISRG Root X1), **bukan** `setInsecure()`.
- Backend memakai user broker `backend` lewat `127.0.0.1:1883`.
- Akun uji `iotadmin` (`readwrite #`) hanya untuk pengujian: hapus dari `passwd` dan `acl` setelah user `backend` dan user node berjalan, dan ganti passwordnya jika sempat dibiarkan terbuka.
- Port 1883, 9001, 3001, 3306 tidak dibuka di UFW. Karena Docker menulis aturan iptables sendiri, port broker di-bind ke `127.0.0.1` di `docker-compose.yml`; jangan diubah menjadi `0.0.0.0`.
- REST: Bearer `API_TOKEN` (perbandingan constant-time); login user (JWT) menyusul.
- Validasi body dengan zod; payload MQTT disanitasi dan dibatasi 4 KB.
- Private key sertifikat hanya ada di server; tidak pernah masuk firmware atau kode web.
- Jangan commit `.env` atau laporan instalasi yang berisi password.

## 8. Struktur folder (inti)

```text
iot-kel2/
├── README.md, STAGE1.md, .env.example
├── deploy/nginx-iot.conf, deploy/mosquitto/{iot.conf,acl,certbot-deploy-hook.sh}   # versi lama (systemd), lihat STAGE1.md
├── docs/PROTOCOL.md, DEPLOY.md, DOCKER-SETUP.md, DATABASE.md, DESIGN-SYSTEM.md
├── server/src/
│   ├── index.js, config.js
│   ├── mqtt/{client.js,topics.js}
│   ├── http/nodeRoutes.js
│   ├── services/nodeRegistry.js
│   └── db/schema.sql                # masih SQLite lama; pengganti MariaDB ada di docs/DATABASE.md
├── server/test/                     # node --test
├── web/                             # Vue; build → dist
└── firmware/esp32-node/{platformio.ini,include/config.example.h,src/main.cpp}
```

Di VPS (di luar repo): `/opt/mosquitto/{docker-compose.yml,config/,data/,log/,certs/}`.

Tidak dipakai: `docker-compose.yml` dan `server/Dockerfile` di repo ini (itu untuk containerize API, bukan broker),
`deploy/Caddyfile`, dan folder bersarang `iot-monitor/` (salinan lama dari rancangan WebSocket).

## 9. Roadmap

| Fase | Hasil | Selesai kalau | Status |
|---|---|---|---|
| **1** | MQTT end-to-end: ESP ↔ broker ↔ backend, perintah + ack, jadwal | Toggle via API menyalakan relay; node baru muncul otomatis | ESP → broker terbukti (sketsa uji). Backend ↔ broker dan firmware proyek belum diuji |
| **2** | MariaDB: riwayat ON/OFF, estimasi kWh harian | Angka kWh per hari benar terhadap log | Belum |
| **3** | Login user + dashboard Vue dengan polling `/api/nodes` | Kontrol & status dari HP | Belum |
| **4** | Halaman Usage/Activity, jadwal dari UI, push WebSocket dari backend | Grafik 7/30 hari | Belum |
| **5** | PWA, polish, retention, backup | Installable | Belum |

## Keputusan yang sudah diganti

| Dulu | Sekarang |
|---|---|
| WebSocket `/ws/node` dari ESP | HTTP polling (Stage 0) → **MQTT** (Stage 1) |
| Caddy/Docker untuk seluruh aplikasi | Nginx + systemd di host untuk API; **Docker hanya untuk Mosquitto** |
| Mosquitto dari `apt` (systemd, `/etc/mosquitto`) | Mosquitto di Docker (`/opt/mosquitto`), sesuai VPS yang sudah jalan |
| SQLite | **MariaDB** (sudah terpasang di VPS) |
| Topik usulan laporan server `devices/<id>/...` dan topik uji `test/esp32c3` | `iot/<nodeId>/<jenis>` (sesuai kode backend dan ACL) |
| Dashboard WSS langsung ke broker (`/mqtt` → 9001) | Dashboard → REST ke backend; WSS ke broker ditunda |
| Token tunggal untuk semua ESP | Kredensial MQTT per node + ACL |
