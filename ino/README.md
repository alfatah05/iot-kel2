# Firmware Arduino (`ino/`)

Sketsa untuk di-upload ke **ESP32-C3** lewat Arduino IDE.

## Library

- **PubSubClient** (Nick O'Leary) — Library Manager

## Board

- Board: **ESP32C3 Dev Module**
- USB CDC On Boot: **Enabled** (penting untuk Super Mini agar Serial muncul)
- Upload speed: 115200
- Serial Monitor: **115200 baud**

## Konfigurasi di `ino.ino`

| Macro / variabel | Arti |
|---|---|
| `WIFI_SSID` / `WIFI_PASS` | WiFi 2.4 GHz |
| `NODE_ID` | id node (`lampu1`) = bagian topik + clientId |
| `MQTT_USER` / `MQTT_PASS` | kredensial broker (uji: `iotadmin`) |
| `SAFE_MODE` | **1** = tidak drive relay, hanya Serial |
| `MQTT_VERIFY_CA` | **1** = verifikasi ISRG Root X1 |

## Alur uji Serial (SAFE_MODE=1)

1. Upload sketsa, buka Serial Monitor 115200.
2. Urutan log yang diharapkan:
   - `WiFi OK`
   - `NTP OK`
   - `MQTT OK`
   - `>> status online`
   - `>> telemetry seq=...` tiap ±15 detik
3. Di server: `GET /api/nodes` harus memunculkan `lampu1` (online).
4. Toggle dari dashboard / `POST /api/nodes/lampu1/cmd` body:
   ```json
   { "dev": "lampu", "action": "set", "on": true }
   ```
5. Serial harus menampilkan `<< cmd ...` lalu `>> ack ... ok=1` dan `[SAFE] relay would be ON`.

## Aktifkan relay

1. Pastikan uji di atas sukses.
2. Set `#define SAFE_MODE 0`
3. Hubungkan relay ke `PIN_RELAY` (default GPIO 4)
4. Upload ulang

## Topik MQTT

```
iot/lampu1/telemetry   ESP → server
iot/lampu1/status      ESP → server (retained + LWT)
iot/lampu1/ack         ESP → server
iot/lampu1/cmd         server → ESP
iot/lampu1/config      server → ESP (retained)
```

## Produksi

- Buat user Mosquitto = `NODE_ID` (bukan `iotadmin`)
- ACL pattern di `deploy/mosquitto/acl`
- `MQTT_USER` = `NODE_ID`, password node
