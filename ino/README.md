# Firmware ESP32 (Arduino IDE)

## Fitur FW 0.4.0

- **Bypass sensor** (`action: set`) — relay ikut toggle, abaikan PIR & jadwal
- **Auto** (`action: auto`) — ON jika **salah satu jadwal enabled** aktif **dan** ada gerakan dalam `hold` detik
- **Multi jadwal** (maks 6) di config MQTT:
```json
{
  "v": 2,
  "hold": 60,
  "watt": 12,
  "schedules": [
    { "id": "s1", "on": "18:00", "off": "06:00", "enabled": true },
    { "id": "s2", "on": "12:00", "off": "13:00", "enabled": false }
  ]
}
```
- **Waktu nyala** `on_s` (detik sejak boot) + **watt** di telemetry untuk estimasi kWh

## Upload

1. Buka `ino.ino` + `root_ca.h` di folder yang sama
2. Board: **ESP32C3 Dev Module**, USB CDC On Boot = Enabled
3. Library: PubSubClient
4. Serial 115200 — cek `SAFE_MODE` (1 = tanpa drive relay)
5. Pin default: PIR=GPIO5, RELAY=GPIO4

## Wiring

| Fungsi | GPIO |
|--------|------|
| PIR digital OUT | 5 |
| Relay IN | 4 |

Setelah uji Serial OK, set `#define SAFE_MODE 0`.
