> **DOKUMEN LAMA — JANGAN DIPAKAI.** Folder `iot-monitor/` adalah salinan rancangan awal (WebSocket, SQLite, Caddy/Docker).
> Yang berlaku adalah dokumen di folder induk: `../README.md`, `../STAGE1.md`, `../docs/DEPLOY.md`.

# IoT Monitor

Website monitoring penggunaan listrik dan perangkat IoT (lampu, smart plug, kipas, sensor) berbasis ESP32.
Mobile-first, PWA, data realtime lewat **WebSocket**.

> Dokumen ini adalah rancangan awal (arsitektur + struktur folder + sistem desain). Belum ada kode aplikasi,
> yang ada hanya kerangka, skema database, konfigurasi deploy, dan stylesheet design system.

## Daftar isi

1. [Tujuan dan batasan](#1-tujuan-dan-batasan)
2. [Stack](#2-stack)
3. [Arsitektur](#3-arsitektur)
4. [Komponen dan tanggung jawab](#4-komponen-dan-tanggung-jawab)
5. [Alur data](#5-alur-data)
6. [Model data](#6-model-data)
7. [REST API](#7-rest-api)
8. [Keamanan](#8-keamanan)
9. [Deployment dan anggaran RAM](#9-deployment-dan-anggaran-ram)
10. [Struktur folder](#10-struktur-folder)
11. [Pemetaan halaman UI ke data](#11-pemetaan-halaman-ui-ke-data)
12. [Roadmap](#12-roadmap)
13. [Keputusan yang masih terbuka](#13-keputusan-yang-masih-terbuka)

Dokumen pendamping: [`docs/PROTOCOL.md`](docs/PROTOCOL.md) (protokol WebSocket) dan
[`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md) (sistem desain UI).

---

## 1. Tujuan dan batasan

**Tujuan**

- Melihat penggunaan listrik rumah secara live (daya, tegangan, arus) dan historis (hari, 7 hari, 30 hari).
- Melihat dan mengontrol perangkat IoT (nyala/mati) dari HP.
- Melihat penggunaan per perangkat plus total keseluruhan.
- Mencatat aktivitas (perangkat dinyalakan, offline, dan sebagainya).

**Batasan yang sudah ditetapkan**

| Batasan | Dampak pada desain |
|---|---|
| Komunikasi web ↔ ESP memakai **WebSocket** | Server harus menahan koneksi panjang. Shared hosting PHP tidak cocok |
| Server **2 GB RAM** | Hindari layanan berat (Kafka, Elasticsearch, Postgres dengan setelan besar). Pilih komponen ringan |
| Mobile-first, gaya iOS pill + glass blur, hitam putih | Lihat design system |

**Di luar cakupan awal**: multi-tenant skala besar, aplikasi native, OTA firmware, integrasi asisten suara.

---

## 2. Stack

| Lapisan | Pilihan | Catatan |
|---|---|---|
| Firmware | ESP32 + Arduino framework (PlatformIO) | `WebSockets` (links2004), `ArduinoJson`, `PZEM-004T-v30` |
| Server | Node.js LTS + **Fastify** + **ws** (via `@fastify/websocket`) | Satu proses, satu bahasa dengan frontend |
| Validasi pesan | **zod** | Semua pesan masuk (REST dan WS) divalidasi |
| Database | **SQLite** (`better-sqlite3`, mode WAL) | Tanpa proses terpisah, hemat RAM. Lapisan akses data dipisah supaya bisa pindah ke Postgres |
| Auth | Cookie sesi (JWT httpOnly) untuk user, token acak per node untuk ESP | |
| Frontend | **Vue 3 + Vite + Pinia + Vue Router**, PWA | Sama dengan rencana stack Dysplify |
| Styling | CSS biasa dengan design token (`tokens.css`) | Tidak memakai framework CSS, supaya gaya glass tetap presisi |
| Reverse proxy | **Caddy** | TLS otomatis, WebSocket diteruskan tanpa konfigurasi tambahan |
| Deploy | Docker Compose di satu VPS | |

Alasan tidak memakai Socket.IO: ESP32 tidak punya client resmi yang bagus, dan WebSocket polos sudah cukup.
Alasan tidak memakai MQTT: kamu memilih WebSocket, dan dengan satu server sendiri broker tambahan tidak diperlukan.

---

## 3. Arsitektur

```mermaid
flowchart LR
  subgraph Rumah
    N1[ESP32 node 1<br/>relay + PZEM]
    N2[ESP32 node 2<br/>sensor]
  end

  subgraph VPS["VPS 2 GB"]
    C[Caddy<br/>TLS + routing]
    subgraph S["Server Node.js (1 proses)"]
      NH[Node Hub<br/>/ws/node]
      CH[Client Hub<br/>/ws/client]
      API[REST API<br/>/api/*]
      SV[Services<br/>ingest, presence,<br/>commands, retention]
    end
    DB[(SQLite<br/>WAL)]
    W[Static PWA<br/>web/dist]
  end

  B[Browser / PWA<br/>HP]

  N1 -- wss --> C
  N2 -- wss --> C
  B -- https + wss --> C
  C --> NH
  C --> CH
  C --> API
  C --> W
  NH <--> SV
  CH <--> SV
  API <--> SV
  SV <--> DB
```

**Prinsip utama**

1. **ESP32 adalah client.** ESP menyambung keluar ke server, jadi tidak perlu port forwarding dan tembus NAT.
2. **Browser tidak bicara langsung ke ESP.** Semua lewat server, karena server yang tahu kepemilikan perangkat,
   menyimpan riwayat, dan menentukan status online/offline.
3. **Satu node = satu ESP32 = satu koneksi WebSocket**, tetapi satu node boleh membawa banyak *device*
   (misalnya 4 channel relay). Ini membuat desain tetap berlaku kalau kamu memakai satu ESP per lampu
   maupun satu ESP untuk banyak lampu.
4. **Server adalah sumber kebenaran status.** Browser menampilkan status dari server, bukan menebak sendiri.
   Tombol toggle baru berubah permanen setelah ada `ack` dari ESP.
5. **Agregasi dilakukan saat data masuk**, bukan lewat cron. Halaman Usage membaca tabel agregasi per jam,
   sehingga grafik 30 hari tetap cepat.

---

## 4. Komponen dan tanggung jawab

### Server (`server/src`)

| Modul | Tanggung jawab |
|---|---|
| `ws/nodeHub.js` | Menerima koneksi ESP, autentikasi token, memetakan `node_id → socket`, meneruskan pesan ke services |
| `ws/clientHub.js` | Menerima koneksi browser (dengan tiket), mengirim `snapshot` saat tersambung lalu `state` delta, menerima perintah |
| `ws/protocol.js` | Skema zod untuk semua tipe pesan, versi protokol, kode penutupan |
| `ws/heartbeat.js` | Ping server, menutup socket yang mati |
| `services/ingest.js` | Memproses telemetri: validasi, hitung delta kWh, upsert agregasi per jam, simpan raw sampel tiap 60 detik |
| `services/presence.js` | Menentukan online/offline dari aktivitas terakhir, menulis event saat status berubah |
| `services/commands.js` | Kirim perintah ke node, tunggu `ack` (timeout 5 detik), laporkan hasil ke browser |
| `services/retention.js` | Hapus raw sampel lebih tua dari N hari (default 7) |
| `http/*.routes.js` | REST API: auth, perangkat, usage, activity, settings |
| `db/` | Koneksi, migrasi, repository per tabel |

### Web (`web/src`)

| Bagian | Tanggung jawab |
|---|---|
| `composables/useSocket.js` | Satu koneksi WebSocket untuk seluruh app, auto-reconnect dengan backoff, tiket baru tiap reconnect |
| `stores/devices.js` | State perangkat live (diisi `snapshot` lalu `state`), aksi toggle optimistis dengan rollback |
| `stores/usage.js` | Data halaman Usage per periode (REST) |
| `views/` | Dashboard, Usage, Activity, Settings, Login |
| `components/` | Komponen UI sesuai katalog design system |
| `styles/` | `tokens.css`, `base.css`, `components.css` |

### Firmware (`firmware/esp32-node`)

| Modul | Tanggung jawab |
|---|---|
| `ws_client` | Koneksi `wss`, header token, reconnect dengan backoff, heartbeat |
| `meter` | Baca PZEM (V, A, W, kWh) |
| `relay` | Kontrol relay, simpan status terakhir di NVS agar pulih setelah mati listrik |
| `protocol` | Susun dan parse JSON sesuai `docs/PROTOCOL.md` |

---

## 5. Alur data

### 5.1 Telemetri (ESP → server → browser)

```mermaid
sequenceDiagram
  participant E as ESP32
  participant S as Server
  participant D as SQLite
  participant B as Browser
  E->>S: telemetry {devs:[{id,w,v,a,kwh,on}]}
  S->>S: validasi (zod), cek kepemilikan
  S->>D: upsert rollup per jam (kWh, rata-rata W, max W)
  S->>D: raw sampel (maks 1 per 60 detik per device)
  S-->>B: state {dev, status, w, v, a}
```

- Interval telemetri default 10 detik (server dapat mengubahnya lewat `hello_ack`).
- **Hitung kWh**: ESP mengirim kWh kumulatif dari PZEM. Server menghitung selisih dari pembacaan sebelumnya.
  Kalau selisih negatif (PZEM di-reset) atau tidak masuk akal, server membuang selisih itu dan memakai
  integrasi `watt × Δt` untuk interval tersebut.

### 5.2 Perintah (browser → server → ESP)

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  participant E as ESP32
  B->>S: cmd {id, dev, action:set, on:false}
  S->>S: cek kepemilikan + node online
  S->>E: cmd {id, dev, action:set, on:false}
  E->>E: ubah relay
  E->>S: ack {id, ok:true, on:false}
  S->>S: tulis event
  S-->>B: cmd_result {id, ok:true}
  S-->>B: state {dev, on:false}
```

- Kalau tidak ada `ack` dalam 5 detik, server mengirim `cmd_result {ok:false, err:"timeout"}` dan browser
  mengembalikan toggle ke posisi semula.
- Kalau node offline, perintah langsung ditolak (`err:"node_offline"`). Perintah tidak diantrikan, supaya
  lampu tidak menyala tiba-tiba saat ESP kembali online.

### 5.3 Presence (online/offline)

- Server menandai node **offline** kalau tidak ada pesan apa pun selama 45 detik atau socket tertutup.
- Perubahan status ditulis ke tabel `events` dan di-broadcast ke browser.
- Saat ESP tersambung kembali dengan koneksi baru, koneksi lama untuk node yang sama ditutup (kode 4009).

### 5.4 Snapshot saat browser tersambung

Browser baru tersambung → server langsung mengirim `snapshot` berisi seluruh perangkat dan statusnya,
jadi tidak perlu panggilan REST tambahan untuk dashboard. Setelah itu hanya `state` delta yang dikirim.

---

## 6. Model data

Skema lengkap ada di [`server/src/db/schema.sql`](server/src/db/schema.sql).

| Tabel | Isi |
|---|---|
| `users` | Akun (email, password hash) |
| `nodes` | ESP32 fisik: nama, hash token, `last_seen_at`, versi firmware |
| `devices` | Lampu/plug/kipas/sensor, terikat ke node. Punya `kind` (`load` atau `main`) |
| `readings` | Sampel mentah (maks 1 per menit per device), disimpan 7 hari |
| `rollups_hourly` | Agregasi per jam: kWh, rata-rata W, max W, detik menyala |
| `events` | Log aktivitas untuk halaman Activity |
| `settings` | Tarif per kWh, target bulanan |

**Total rumah dan "Beban lain"**: perangkat dengan `kind = 'main'` adalah meter utama rumah (PZEM di
MCB utama). *Beban lain* = total meter utama − jumlah semua perangkat `load`. Kalau belum punya meter utama,
total dihitung dari jumlah perangkat saja dan kartu "Beban lain" disembunyikan.

**Zona waktu**: semua waktu disimpan sebagai epoch detik (UTC). Pengelompokan harian memakai offset dari
`TZ_OFFSET_MINUTES` (default 420 untuk WIB).

---

## 7. REST API

Semua endpoint di bawah `/api`, JSON, butuh cookie sesi kecuali `login`.

| Method | Path | Fungsi |
|---|---|---|
| POST | `/auth/login` | Login, set cookie sesi |
| POST | `/auth/logout` | Hapus sesi |
| GET | `/me` | Profil user |
| POST | `/ws-ticket` | Tiket sekali pakai (30 detik) untuk koneksi WebSocket browser |
| GET | `/devices` | Daftar perangkat (konfigurasi, bukan status live) |
| POST | `/nodes` | Buat node baru, **token ditampilkan sekali saja** |
| POST | `/devices` | Tambah perangkat ke node |
| PATCH | `/devices/:id` | Ubah nama, ruangan, daya terukur |
| DELETE | `/devices/:id` | Hapus perangkat |
| GET | `/usage?period=day\|week\|month` | Total, deret grafik, rincian per perangkat |
| GET | `/activity?cursor=` | Log aktivitas (paginasi cursor) |
| GET / PUT | `/settings` | Tarif dan target bulanan |

Status live dan kontrol perangkat **tidak** lewat REST, tetapi lewat WebSocket.

---

## 8. Keamanan

- **TLS wajib** di sisi publik (`wss://` dan `https://`), dikelola Caddy.
- **Token node**: 32 byte acak, disimpan sebagai hash SHA-256 di database, dikirim di header
  `Authorization: Bearer` saat handshake ESP. Token bisa dicabut per node.
- **Browser WebSocket** tidak bisa mengirim header kustom, jadi memakai tiket sekali pakai
  dari `POST /api/ws-ticket` (berlaku 30 detik, terikat ke sesi).
- **Password** di-hash dengan argon2id. Login dibatasi rate limit.
- **Validasi**: ukuran pesan maksimum 4 KB, semua pesan lewat zod, pesan tak dikenal menutup koneksi.
- **Rate limit WebSocket**: node maks 2 pesan/detik, browser maks 5 perintah/detik.
- **Kepemilikan**: setiap perintah dan query dicek terhadap `user_id` pemilik perangkat.
- **ESP32 dan TLS**: handshake `wss` memakai sekitar 40–50 KB RAM heap ESP32. Aman untuk firmware sederhana,
  tetapi sematkan sertifikat root CA (bukan `setInsecure()`) di versi produksi.
- **Beban AC**: relay dan pengukuran tegangan 220 V berbahaya. Pakai modul bersertifikat, box tertutup,
  dan jangan menyentuh rangkaian saat terhubung listrik.

---

## 9. Deployment dan anggaran RAM

Perkiraan pemakaian pada VPS 2 GB:

| Komponen | Perkiraan RAM | Batas di compose |
|---|---|---|
| OS Linux | 150–300 MB | - |
| Server Node.js (Fastify + ws + SQLite) | 60–150 MB | `mem_limit: 256m` |
| Caddy | 20–40 MB | `mem_limit: 64m` |
| Total | sekitar 300–500 MB | sisa lebih dari 1,4 GB |

Langkah deploy:

```bash
cp .env.example .env            # isi DOMAIN, JWT_SECRET, dan lainnya
cd web && npm ci && npm run build && cd ..
docker compose up -d --build
```

### Memulai pengembangan

`package.json` di `server/` dan `web/` sengaja belum berisi dependensi, supaya kamu mendapat versi terbaru
saat mulai. Pasang sendiri:

```bash
# server (Node.js 22+)
cd server
npm i fastify @fastify/websocket @fastify/cookie @fastify/jwt @fastify/rate-limit better-sqlite3 zod @node-rs/argon2

# web
cd ../web
npm i vue vue-router pinia
npm i -D vite @vitejs/plugin-vue vite-plugin-pwa
```

Setelah itu jalankan `npm install` lagi di tiap folder agar `package-lock.json` terbentuk
(`server/Dockerfile` memakai `npm ci` dan membutuhkan berkas itu).

Di `web/src/main.js`, impor stylesheet dengan urutan: `tokens.css`, `base.css`, `components.css`.

Backup: salin berkas SQLite memakai `sqlite3 data/iot.db ".backup 'backup.db'"` (aman saat server berjalan
karena mode WAL), lalu simpan di luar VPS.

---

## 10. Struktur folder

Berkas bertanda ★ sudah berisi di paket ini. Sisanya baru kerangka (folder kosong berisi `.gitkeep`).

```
iot-monitor/
├── README.md                         ★ dokumen ini
├── .env.example                      ★
├── .gitignore                        ★
├── docker-compose.yml                ★
├── deploy/
│   └── Caddyfile                     ★
├── docs/
│   ├── PROTOCOL.md                   ★ protokol WebSocket
│   ├── DESIGN-SYSTEM.md              ★ sistem desain UI
│   └── reference/
│       └── dashboard-iot.html        ★ prototipe UI (Dashboard + Usage)
│
├── server/
│   ├── package.json                  ★
│   ├── Dockerfile                    ★
│   ├── src/
│   │   ├── index.js                  entry: Fastify, register plugin, start
│   │   ├── config.js                 baca env, validasi
│   │   ├── http/
│   │   │   ├── auth.routes.js
│   │   │   ├── devices.routes.js
│   │   │   ├── usage.routes.js
│   │   │   ├── activity.routes.js
│   │   │   └── settings.routes.js
│   │   ├── ws/
│   │   │   ├── nodeHub.js            koneksi ESP
│   │   │   ├── clientHub.js          koneksi browser
│   │   │   ├── protocol.js           skema zod + kode tutup
│   │   │   └── heartbeat.js
│   │   ├── services/
│   │   │   ├── ingest.js
│   │   │   ├── presence.js
│   │   │   ├── commands.js
│   │   │   └── retention.js
│   │   ├── db/
│   │   │   ├── schema.sql            ★
│   │   │   ├── connection.js
│   │   │   ├── migrate.js
│   │   │   └── repos/                satu berkas per tabel
│   │   └── lib/
│   │       ├── tokens.js             generate + hash token
│   │       └── time.js               helper zona waktu dan bucket
│   └── test/
│
├── web/
│   ├── package.json                  ★
│   ├── index.html                    ★
│   ├── vite.config.js
│   ├── public/
│   │   ├── manifest.webmanifest
│   │   └── icons/
│   └── src/
│       ├── main.js
│       ├── App.vue                   layout: <router-view> + BottomNav + FadeBottom
│       ├── router/index.js
│       ├── stores/
│       │   ├── session.js
│       │   ├── devices.js
│       │   └── usage.js
│       ├── composables/
│       │   ├── useSocket.js
│       │   └── useFormat.js          format kWh, Rp, tanggal
│       ├── views/
│       │   ├── DashboardView.vue
│       │   ├── UsageView.vue
│       │   ├── ActivityView.vue
│       │   ├── SettingsView.vue
│       │   └── LoginView.vue
│       ├── components/
│       │   ├── layout/               PageHeader, BottomNav, FadeBottom
│       │   ├── ui/                   GlassCard, StatusPill, Chip, SegmentedControl,
│       │   │                         Switch, ProgressBar, IconCircle, EmptyState
│       │   ├── charts/               BarSpark (batang 24 jam / 7 / 30)
│       │   ├── device/               DeviceCard, DeviceGrid
│       │   └── usage/                UsageHero, UsageRow
│       └── styles/
│           ├── tokens.css            ★ semua token desain
│           ├── base.css              ★ reset, body, layout app
│           └── components.css        ★ gaya komponen bersama
│
└── firmware/
    └── esp32-node/
        ├── platformio.ini            ★
        ├── include/
        │   └── config.example.h      ★ salin jadi config.h (jangan di-commit)
        └── src/
            ├── main.cpp
            ├── ws_client.cpp / .h
            ├── meter.cpp / .h
            ├── relay.cpp / .h
            └── protocol.cpp / .h
```

Aturan struktur:

- `routes` hanya memetakan HTTP ke `services`; logika bisnis tidak ditulis di route.
- Hanya `db/repos/*` yang boleh menulis SQL. Service memanggil repository, bukan `db.prepare` langsung.
  Ini yang membuat pindah ke Postgres kelak tidak menyentuh service.
- Komponen di `web/src/components/ui` tidak boleh tahu soal perangkat atau API. Komponen khusus domain
  ada di `device/` dan `usage/`.
- Warna, radius, dan spasi **hanya** dari `tokens.css`. Tidak ada nilai heksadesimal di berkas `.vue`.

---

## 11. Pemetaan halaman UI ke data

| Halaman (ikon navbar) | Sumber data | Isi |
|---|---|---|
| **Dashboard** (grid) | WebSocket `snapshot` + `state`; REST `/usage?period=day` untuk grafik | Hero penggunaan hari ini, kartu bulan ini, perangkat aktif, insight, grid perangkat 2 kolom dengan filter |
| **Usage** (petir) | REST `/usage?period=` | Pilihan periode, total, grafik, rincian per perangkat (list card), kartu "Beban lain" |
| **Activity** (denyut) | REST `/activity` + event live dari WebSocket | Linimasa kejadian dikelompokkan per hari |
| **Setting** (slider) | REST `/settings`, `/devices`, `/nodes` | Tarif, target bulanan, kelola perangkat dan node, akun |

Wireframe halaman Activity dan Setting ada di `docs/DESIGN-SYSTEM.md` supaya tetap konsisten dengan dua
halaman yang sudah ada.

---

## 12. Roadmap

| Fase | Hasil | Selesai kalau |
|---|---|---|
| 0 | Kerangka repo, server hello-world, deploy Caddy + Docker | `wss://domain/ws/node` bisa tersambung |
| 1 | Satu ESP32 mengirim telemetri, server menyimpan, dashboard menampilkan live | Angka watt di dashboard berubah sesuai beban nyata |
| 2 | Kontrol relay dari dashboard dengan ack dan timeout | Toggle menyalakan lampu sungguhan, gagal ditangani |
| 3 | Agregasi, halaman Usage dengan data nyata | Total harian cocok dengan kWh meter |
| 4 | Activity, Setting, login, manajemen node dan token | Bisa tambah node baru tanpa mengubah kode |
| 5 | PWA (install, ikon, offline shell), hardening, backup | Bisa dipasang di layar utama HP |

---

## 13. Keputusan yang masih terbuka

Asumsi yang dipakai dokumen ini ditandai di sini. Ubah kalau tidak sesuai.

1. **Satu node banyak device** (asumsi): protokol mendukung keduanya. Kalau pasti satu ESP per lampu,
   `devs` di telemetri tetap boleh berisi satu elemen.
2. **Meter utama rumah**: ada atau tidak? Menentukan apakah "Beban lain" ditampilkan.
3. **Akses dari luar rumah** (asumsi: ya, lewat VPS). Kalau hanya lokal, arsitekturnya bisa disederhanakan.
4. **Jumlah pengguna** (asumsi: satu rumah, satu atau sedikit akun). Skema sudah punya `users`, tetapi tanpa
   peran dan tanpa multi-rumah.
5. **Sensor yang dipakai**: PZEM-004T v3 diasumsikan. Alternatif (INA219, ACS712) hanya mengubah `meter.cpp`.
6. **Tarif listrik**: nilai awal Rp 1.444,7/kWh, bisa diubah di Setting.
