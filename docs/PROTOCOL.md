# Protokol WebSocket

Versi protokol: **1**

Dua endpoint, satu server:

| Endpoint | Pengguna | Auth |
|---|---|---|
| `wss://<host>/ws/node` | ESP32 | Header `Authorization: Bearer <node_token>` |
| `wss://<host>/ws/client` | Browser | Query `?ticket=<tiket>` dari `POST /api/ws-ticket` |

Semua pesan berupa teks JSON, maksimum **4 KB**. Frame biner ditolak.

## Format dasar

```json
{ "v": 1, "t": "<tipe>", "...": "..." }
```

- `v` boleh dihilangkan oleh ESP untuk menghemat byte (dianggap 1), tetapi server selalu mengirimnya.
- `t` wajib. Tipe tidak dikenal → server menutup koneksi dengan kode 4002.
- Nama field dibuat pendek karena ESP32 mengirim sering.

| Field | Arti | Satuan |
|---|---|---|
| `w` | daya aktif | watt |
| `v` | tegangan | volt |
| `a` | arus | ampere |
| `kwh` | energi kumulatif dari meter | kWh |
| `on` | status relay | boolean |
| `ts` | waktu pengukuran (opsional) | epoch detik UTC |

---

## 1. Node (ESP32) ↔ Server

### Handshake

1. ESP membuka `wss://<host>/ws/node` dengan header `Authorization: Bearer <token>`.
2. Server memvalidasi hash token. Gagal → tutup dengan kode **4001**.
3. ESP mengirim `hello`.
4. Server membalas `hello_ack`.

**ESP → server: `hello`**

```json
{ "t": "hello", "fw": "1.0.0", "devs": [ { "id": "teras", "type": "lamp" }, { "id": "tv", "type": "plug" } ] }
```

`devs` adalah perangkat yang dikendalikan node ini. Server mencocokkannya dengan tabel `devices`;
`id` yang tidak terdaftar diabaikan dan dicatat di log.

**Server → ESP: `hello_ack`**

```json
{ "v": 1, "t": "hello_ack", "now": 1796213580, "interval": 10 }
```

- `now`: waktu server (epoch detik). ESP memakainya untuk sinkron jam tanpa RTC.
- `interval`: interval telemetri dalam detik yang diminta server.

### Telemetri

**ESP → server: `telemetry`** (setiap `interval` detik)

```json
{ "t": "telemetry", "seq": 1042, "devs": [
  { "id": "teras", "w": 12.4, "v": 221.3, "a": 0.056, "kwh": 3.82, "on": true },
  { "id": "tv",    "w": 85.0, "v": 221.3, "a": 0.39,  "kwh": 41.20, "on": true }
] }
```

- `seq` naik 1 tiap pesan. Server memakainya untuk mendeteksi pesan yang hilang (hanya dicatat, tidak diulang).
- `ts` tiap elemen opsional. Bila tidak ada, server memakai waktu terima.
- Perangkat tanpa pengukuran daya (misalnya sensor suhu) mengirim field yang relevan saja, misalnya `{"id":"suhu","temp":28.1}`.

### Perintah

**Server → ESP: `cmd`**

```json
{ "v": 1, "t": "cmd", "id": "c_8f3a", "dev": "teras", "action": "set", "on": false }
```

**ESP → server: `ack`** (dalam 5 detik)

```json
{ "t": "ack", "id": "c_8f3a", "dev": "teras", "ok": true, "on": false }
```

Gagal: `{ "t": "ack", "id": "c_8f3a", "dev": "teras", "ok": false, "err": "relay_fault" }`

`action` yang didukung versi 1: hanya `set`.

### Event dari perangkat

**ESP → server: `event`** untuk kejadian yang tidak terkait perintah

```json
{ "t": "event", "dev": "teras", "kind": "overcurrent", "data": { "a": 9.8 } }
```

`kind` yang dikenal: `overcurrent`, `relay_fault`, `sensor_error`, `boot`, `manual_toggle`
(tombol fisik ditekan).

### Heartbeat

- ESP mengaktifkan ping bawaan library: `webSocket.enableHeartbeat(15000, 3000, 2)`
  (ping tiap 15 detik, tunggu pong 3 detik, putus setelah 2 kali gagal).
- Server menganggap node **offline** bila tidak ada pesan apa pun selama **45 detik**.

---

## 2. Browser ↔ Server

### Handshake

1. Browser memanggil `POST /api/ws-ticket` (dengan cookie sesi) → `{ "ticket": "..." }`.
2. Browser membuka `wss://<host>/ws/client?ticket=<tiket>`. Tiket berlaku 30 detik dan hanya sekali pakai.
3. Server langsung mengirim `snapshot`.

Setiap reconnect meminta tiket baru.

### Server → browser

**`snapshot`** (sekali saat tersambung)

```json
{ "v": 1, "t": "snapshot",
  "devs": [
    { "id": "teras", "name": "Lampu Teras", "room": "Teras", "type": "lamp",
      "status": "on", "on": true, "w": 12.4, "v": 221.3, "a": 0.056, "at": 1796213580 }
  ],
  "totals": { "w": 154.4, "kwhToday": 8.4 }
}
```

`status`: `on` | `off` | `offline`.

**`state`** (delta, setiap ada telemetri atau perubahan status)

```json
{ "v": 1, "t": "state", "dev": "teras", "status": "on", "on": true, "w": 12.4, "v": 221.3, "a": 0.056, "at": 1796213590 }
```

**`cmd_result`** (hasil perintah dari browser ini)

```json
{ "v": 1, "t": "cmd_result", "id": "c_8f3a", "ok": false, "err": "timeout" }
```

`err`: `node_offline` | `timeout` | `relay_fault` | `forbidden` | `unknown_device` | `rate_limited`.

**`event`** (untuk halaman Activity live)

```json
{ "v": 1, "t": "event", "id": 5521, "dev": "teras", "kind": "turned_off", "at": 1796213591, "by": "user" }
```

### Browser → server

**`cmd`**

```json
{ "t": "cmd", "id": "c_8f3a", "dev": "teras", "action": "set", "on": false }
```

`id` dibuat browser (unik per koneksi) agar `cmd_result` bisa dipasangkan.

---

## 3. Kode penutupan koneksi

| Kode | Arti | Tindakan klien |
|---|---|---|
| 4001 | Tidak terautentikasi (token/tiket salah atau kedaluwarsa) | Node: berhenti dan lapor. Browser: minta tiket baru, jika masih gagal arahkan ke login |
| 4002 | Pelanggaran protokol (JSON salah, tipe tidak dikenal, terlalu besar) | Perbaiki pesan, jangan reconnect cepat |
| 4008 | Rate limit | Tunggu lebih lama sebelum reconnect |
| 4009 | Digantikan koneksi baru dari node yang sama | Jangan reconnect otomatis dari koneksi lama |
| 1001 / 1006 | Server restart / putus jaringan | Reconnect dengan backoff |

## 4. Aturan reconnect

Berlaku untuk node dan browser:

- Backoff eksponensial: 1 s, 2 s, 4 s, ... maksimum 30 s, ditambah jitter acak 0–1 s.
- Setelah tersambung stabil minimal 60 detik, backoff direset.
- Node tidak mengantri telemetri selama offline. Data selama offline dianggap hilang
  (kWh kumulatif tetap benar karena server menghitung selisihnya saat tersambung lagi).

## 5. Perubahan protokol

- Tambah field baru: boleh tanpa menaikkan versi, penerima harus mengabaikan field yang tidak dikenal.
- Mengubah arti field atau menghapusnya: naikkan `v`. Server menolak node dengan `v` yang tidak didukung
  dan menutup koneksi dengan kode 4002.
