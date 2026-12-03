# Protokol HTTP polling (Stage 0+)

Versi protokol: **1**

Transport: **HTTPS JSON** (bukan WebSocket).
ESP32 memanggil server secara berkala (poll). Perintah ke perangkat dikirim sebagai
balasan poll.

| Endpoint | Arah | Auth |
|---|---|---|
| `POST /api/node/poll` | ESP → server | `Authorization: Bearer <NODE_TOKEN>` |
| `POST /api/node/cmd` | Admin/app → server (antrian) | Bearer token (Stage 0: sama `NODE_TOKEN`) |
| `GET /api/node/status` | Debug | — |
| `GET /api/health` | Monitor | — |

Semua body JSON, sebaiknya &lt; 4 KB.

## Siklus ESP

1. Tiap `interval` detik (default 10), ESP `POST /api/node/poll`.
2. Body berisi telemetri (+ optional `acks` dari perintah sebelumnya).
3. Respons berisi `cmds` yang harus dijalankan.
4. Poll berikutnya boleh mengirim `acks` untuk perintah itu.

```text
ESP --POST /api/node/poll {devs, acks?}--> Server
ESP <-- { now, interval, cmds: [...] } ---- Server
```

## POST /api/node/poll

**Request**

```json
{
  "fw": "1.0.0",
  "seq": 1042,
  "devs": [
    { "id": "teras", "w": 12.4, "v": 221.3, "a": 0.056, "kwh": 3.82, "on": true },
    { "id": "tv", "w": 85.0, "v": 221.3, "a": 0.39, "kwh": 41.2, "on": true }
  ],
  "acks": [
    { "id": "c_8f3a", "dev": "teras", "ok": true, "on": false }
  ]
}
```

Field perangkat opsional sesuai jenis (sensor boleh kirim `temp` saja).

**Response 200**

```json
{
  "v": 1,
  "now": 1796213580,
  "interval": 10,
  "cmds": [
    { "v": 1, "t": "cmd", "id": "c_8f3a", "dev": "teras", "action": "set", "on": false }
  ]
}
```

- `now`: epoch detik server (sinkron jam ESP).
- `interval`: detik sampai poll berikutnya yang disarankan.
- `cmds`: kosong `[]` jika tidak ada perintah.

**Error**

- `401` — token salah
- `400` — body tidak valid

## POST /api/node/cmd

Menaruh perintah di antrian; ESP menjemputnya di poll berikutnya.

```json
{ "dev": "teras", "action": "set", "on": false }
```

Response: `{ "ok": true, "id": "c_...", "pending": true }`

Latency kontrol ≈ 0 … `interval` detik (rata-rata setengah interval).

## Online / offline

Node dianggap **online** jika `POST /api/node/poll` terakhir &lt; `OFFLINE_AFTER_S` (default 45 detik).

## Field singkat

| Field | Arti | Satuan |
|---|---|---|
| `w` | daya | watt |
| `v` | tegangan (di reading) / versi protokol (di root response) | volt / — |
| `a` | arus | ampere |
| `kwh` | energi kumulatif | kWh |
| `on` | status relay | boolean |

## Catatan migrasi dari WebSocket

Endpoint `wss://…/ws/node` **dihapus** di Stage 0 polling.
Firmware dan deploy memakai HTTP saja lewat Nginx.
