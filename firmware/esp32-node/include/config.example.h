// Salin berkas ini menjadi config.h dan isi nilainya. config.h tidak boleh di-commit.
#pragma once

// ---- WiFi ----
#define WIFI_SSID "nama-wifi"
#define WIFI_PASS "password-wifi"

// ---- Identitas node ----
// NODE_ID dipakai sebagai: username MQTT, client id, dan bagian topik (iot/<NODE_ID>/...).
// Harus unik per ESP, hanya huruf/angka/-/_ (maks 32). Contoh: lampu-teras
#define NODE_ID "lampu1"
#define DEV_ID "lampu"          // id perangkat di dalam node ini (muncul di telemetri)
#define FW_VERSION "0.2.0"

// ---- MQTT broker ----
#define MQTT_HOST "iot.contoh.my.id"
#define MQTT_PORT 8883          // 8883 = TLS, 1883 = tanpa TLS (hanya untuk uji di LAN)
#define MQTT_USE_TLS 1
#define MQTT_INSECURE 1         // 1 = tidak memverifikasi sertifikat (hanya uji coba!)
                                // Produksi: set 0 dan isi MQTT_CA_CERT di bawah.
#define MQTT_PASS "password-node-ini"
#define MQTT_BASE_TOPIC "iot"

// Hanya dipakai bila MQTT_INSECURE = 0. Tempel root CA (untuk Let's Encrypt: ISRG Root X1).
// #define MQTT_CA_CERT "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----\n"

// ---- Waktu (NTP) ----
#define TZ_OFFSET_S (7 * 3600)  // WIB

// ---- Pin (ESP32-C3: hindari GPIO2, 8, 9 karena strapping) ----
#define PIN_RELAY 4
#define PIN_PIR 5               // HC-SR501: output 3.3V, aman untuk pin C3
#define RELAY_ACTIVE_LOW 0      // 1 jika modul relay aktif saat pin LOW

// ---- Perilaku bawaan (bisa diubah dari aplikasi lewat topik config) ----
#define DEFAULT_ON_MIN (18 * 60)  // jadwal aktif mulai 18:00
#define DEFAULT_OFF_MIN (6 * 60)  // sampai 06:00
#define DEFAULT_HOLD_S 60         // lampu tetap nyala sekian detik setelah gerakan terakhir

#define TELEMETRY_INTERVAL_MS 15000  // harus < OFFLINE_AFTER_S/2 di server
