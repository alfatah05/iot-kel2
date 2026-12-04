# Protokol MQTT

Versi protokol: **1**

Transport: **MQTT** lewat broker Mosquitto 2 yang berjalan di Docker di VPS (`dewa.nbil.my.id`, lihat
[DOCKER-SETUP.md](./DOCKER-SETUP.md)). ESP32 terhubung keluar ke broker (TLS, port 8883);
backend Node terhubung ke broker secara lokal (port 1883, hanya 127.0.0.1).
Browser **tidak** bicara MQTT — hanya REST ke backend. Listener WebSocket broker (9001, lokal) belum dipakai.

```text
ESP32 <--MQTT/TLS 8883--> Mosquitto <--MQTT 127.0.0.1:1883--> Backend Node <--REST--> Browser
```

## Parameter koneksi ESP

| Parameter | Nilai |
|---|---|
| Host / port | `dewa.nbil.my.id` / `8883` |
| TLS | TLS 1.2+, sertifikat server diverifikasi dengan Root CA ISRG Root X1 (tanpa `setInsecure()`) |
| Waktu | Jam harus sudah sinkron (NTP) sebelum TLS, kalau tidak sertifikat dianggap belum berlaku |
| Username | `NODE_ID` (harus ada di `passwd` broker) |
| Client ID | `NODE_ID` (client ID kembar akan saling memutus) |
| Password | password node di broker |
| Keep-alive / buffer | 30 detik / 512 byte |
| Last Will | `iot/<NODE_ID>/status` = `offline`, QoS 1, retained |
| WiFi | 2.4 GHz saja; untuk ESP32-C3 Super Mini mungkin perlu `WiFi.setTxPower(WIFI_POWER_8_5dBm)` |

Sketsa uji yang sudah terbukti menyambung memakai topik `test/esp32c3` dan `test/esp32c3/status`. Topik itu hanya
untuk uji. Firmware proyek memakai pola di bawah (`iot/<nodeId>/...`), yang juga dipakai backend dan ACL.
Usulan `devices/<id>/...` di laporan instalasi server tidak dipakai.

## Topik

Pola: `<base>/<nodeId>/<jenis>` — `base` default `iot`, `nodeId` = id unik ESP (`[A-Za-z0-9_-]`, maks 32).

| Topik | Arah | QoS | Retained | Isi |
|---|---|---|---|---|
| `iot/<nodeId>/telemetry` | ESP → server | 0 | tidak | status & sensor, tiap interval + saat berubah |
| `iot/<nodeId>/status` | ESP → server | 1 (LWT) | **ya** | `online` / `offline` |
| `iot/<nodeId>/ack` | ESP → server | 0 | tidak | hasil sebuah perintah |
| `iot/<nodeId>/cmd` | server → ESP | 1 | tidak | perintah on/off/auto |
| `iot/<nodeId>/config` | server → ESP | 1 | **ya** | jadwal & parameter |

**Menambah ESP baru:** cukup beri `NODE_ID` baru di firmware dan buat user di broker
(`mosquitto_passwd`). Node muncul otomatis di `GET /api/nodes` begitu mengirim pesan pertama.
Tidak ada perubahan kode server.

## Keamanan topik (ACL broker)

Username MQTT ESP = `NODE_ID`. File `deploy/mosquitto/acl` memakai `%u`, sehingga tiap ESP hanya bisa
menulis `telemetry/status/ack` miliknya dan membaca `cmd/config` miliknya. ESP tidak bisa
menyamar sebagai node lain. User `backend` boleh semua topik `iot/#`.

Di broker yang berjalan sekarang, ACL baru berisi akun uji `iotadmin` (`readwrite #`). User `backend`, user per node,
dan baris `pattern` harus ditambahkan (lihat [DOCKER-SETUP.md](./DOCKER-SETUP.md)), lalu `iotadmin` dihapus.

## telemetry (ESP → server)

```json
{
  "fw": "0.2.0",
  "seq": 1042,
  "mode": "auto",
  "rssi": -61,
  "devs": [
    { "id": "lampu", "on": true, "motion": false }
  ]
}
```

- `mode`: `auto` (jadwal + PIR) atau `manual` (mengikuti perintah).
- `devs[]`: satu node boleh punya banyak perangkat. Field opsional per perangkat:
  `on` (relay), `motion` (PIR), `w`, `v`, `a`, `kwh`, `temp` (bila ada sensor).
- Maks 4 KB. Server membuang field yang tidak dikenal.

## status (ESP → server, retained)

Isi teks polos `online` atau `offline`.
ESP mendaftarkan **Last Will** `offline` (retained) saat connect, lalu mem-publish `online` (retained).
Jika ESP mati/putus mendadak, broker sendiri yang menerbitkan `offline`.

Node dianggap **online** jika status ≠ `offline` **dan** pesan terakhir < `OFFLINE_AFTER_S` (default 45 detik).

## cmd (server → ESP)

```json
{ "v": 1, "t": "cmd", "id": "c_lq3x9a1b2", "dev": "lampu", "action": "set", "on": true }
{ "v": 1, "t": "cmd", "id": "c_lq3xa7k9z", "dev": "lampu", "action": "auto" }
```

- `set` + `on`: masuk mode **manual**, lampu mengikuti `on`.
- `auto`: kembali ke mode otomatis (jadwal + PIR).
- `id`: dipakai ESP untuk membalas lewat `ack`.

## ack (ESP → server)

```json
{ "id": "c_lq3x9a1b2", "dev": "lampu", "ok": true, "on": true }
{ "id": "c_lq3xa7k9z", "dev": "lampu", "ok": false, "err": "bad_cmd" }
```

Status perintah di API: `pending` → `ok` / `failed`, atau `timeout` bila tidak ada ack dalam `CMD_TIMEOUT_MS`.

## config (server → ESP, retained)

```json
{ "v": 1, "sched": { "on": "18:00", "off": "06:00" }, "hold": 60 }
```

- `sched`: jendela waktu (WIB) lampu boleh menyala otomatis. Boleh melewati tengah malam.
- `hold`: detik lampu tetap nyala setelah gerakan terakhir (5–3600).
- Karena **retained**, ESP yang baru menyala/reconnect langsung menerima konfigurasi terakhir.
  ESP juga menyimpannya di flash (NVS), jadi jadwal tetap berlaku walau reboot tanpa WiFi.
- Backend memuat ulang config dari broker saat start (subscribe `+/config`), jadi belum perlu database
  untuk menyimpannya.

## Logika di ESP (penting)

Keputusan lampu ON/OFF dijalankan **lokal di ESP**:

`auto`: ON jika (jam sekarang dalam `sched`) **dan** (ada gerakan dalam `hold` detik terakhir).

Server hanya mengirim perintah manual dan jadwal. Lampu tetap bekerja saat internet/broker mati.
Jam diambil dari NTP; jika belum sinkron, jadwal dianggap "selalu aktif" supaya PIR tetap berfungsi.

## REST API untuk browser/admin

Web memanggil path relatif `/api/...` pada origin yang sama (Nginx → `127.0.0.1:3001`). Semua `/api/nodes*` butuh
`Authorization: Bearer <API_TOKEN>` (login user menyusul); `/api/health` terbuka. Data node (state, config, riwayat
perintah) diambil dari memori backend; riwayat jangka panjang masuk MariaDB di fase 2 ([DATABASE.md](./DATABASE.md)).

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/health` | health, `transport: "mqtt"`, `mqttConnected` |
| GET | `/api/nodes` | semua node + status |
| GET | `/api/nodes/:id` | satu node (devs, config, riwayat perintah) |
| POST | `/api/nodes/:id/cmd` | `{ "dev":"lampu", "action":"set", "on":true }` atau `{ "dev":"lampu", "action":"auto" }` |
| PUT | `/api/nodes/:id/config` | `{ "sched": {"on":"18:00","off":"06:00"}, "hold": 60 }` |

`POST .../cmd` mengembalikan `{ ok, id, pending: true }`; cek hasilnya di `GET /api/nodes/:id` (`cmds[].state`).
Kode `503 mqtt_unavailable` bila backend tidak terhubung ke broker.
