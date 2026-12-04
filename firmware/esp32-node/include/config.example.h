// Salin berkas ini menjadi config.h dan isi nilainya. config.h tidak boleh di-commit.
#pragma once

// ---- WiFi (2.4 GHz saja; ESP32-C3 tidak support 5 GHz) ----
#define WIFI_SSID "nama-wifi"
#define WIFI_PASS "password-wifi"

// ---- Identitas node ----
// NODE_ID = username MQTT + client id + bagian topik iot/<NODE_ID>/...
// Harus sama dengan user di mosquitto passwd. Hanya [A-Za-z0-9_-], maks 32.
#define NODE_ID "lampu1"
#define DEV_ID "lampu"
#define FW_VERSION "0.2.0"

// ---- MQTT broker (VPS) ----
#define MQTT_HOST "dewa.nbil.my.id"
#define MQTT_PORT 8883
#define MQTT_USE_TLS 1
#define MQTT_INSECURE 0         // produksi: 0 + isi MQTT_CA_CERT (ISRG Root X1)
#define MQTT_PASS "password-node-ini"
#define MQTT_BASE_TOPIC "iot"

// Wajib bila MQTT_INSECURE = 0. Tempel PEM ISRG Root X1 (satu baris \n).
// #define MQTT_CA_CERT "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----\n"

// ---- Waktu (NTP) ----
#define TZ_OFFSET_S (7 * 3600)  // WIB

// ---- Pin (ESP32-C3: hindari GPIO2, 8, 9 strapping) ----
#define PIN_RELAY 4
#define PIN_PIR 5
#define RELAY_ACTIVE_LOW 0

// ---- Perilaku bawaan (bisa diubah lewat topik config) ----
#define DEFAULT_ON_MIN (18 * 60)
#define DEFAULT_OFF_MIN (6 * 60)
#define DEFAULT_HOLD_S 60

#define TELEMETRY_INTERVAL_MS 15000  // < OFFLINE_AFTER_S/2 di server
