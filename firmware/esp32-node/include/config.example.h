// Salin berkas ini menjadi config.h dan isi nilainya. config.h tidak boleh di-commit.
#pragma once

// ---- Uji dulu: 1 = Serial only, GPIO relay tidak di-drive ----
#define SAFE_MODE 1

// ---- WiFi (2.4 GHz saja; ESP32-C3 tidak support 5 GHz) ----
#define WIFI_SSID "nama-wifi"
#define WIFI_PASS "password-wifi"

// ---- Identitas node ----
// NODE_ID = username MQTT + client id + bagian topik iot/<NODE_ID>/...
// Harus sama dengan user di mosquitto passwd. Hanya [A-Za-z0-9_-], maks 32.
#define NODE_ID "lampu1"
#define DEV_ID "lampu"
#define FW_VERSION "0.5.0"

// ---- Claim (multi-user) ----
// PIN yang harus dimasukkan di web saat claim node.
// Hanya orang yang flash firmware ini yang tahu PIN-nya.
// Kosongkan jika tidak ingin claim (node tetap shared).
#define CLAIM_PIN "123456"

// ---- MQTT broker (VPS) ----
#define MQTT_HOST "dewa.nbil.my.id"
#define MQTT_PORT 8883
#define MQTT_USE_TLS 1
#define MQTT_INSECURE 0
#define MQTT_PASS "password-node-ini"
#define MQTT_BASE_TOPIC "iot"

// Wajib bila MQTT_INSECURE = 0. Tempel PEM ISRG Root X1.
// #define MQTT_CA_CERT "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----\n"

// ---- Waktu (NTP) ----
#define TZ_OFFSET_S (7 * 3600)

// ---- Pin (ESP32-C3: hindari GPIO2, 8, 9 strapping) ----
#define PIN_RELAY 4
#define PIN_PIR 5
#define RELAY_ACTIVE_LOW 0

// ---- Perilaku bawaan ----
#define DEFAULT_ON_MIN (18 * 60)
#define DEFAULT_OFF_MIN (6 * 60)
#define DEFAULT_HOLD_S 60

#define TELEMETRY_INTERVAL_MS 15000
