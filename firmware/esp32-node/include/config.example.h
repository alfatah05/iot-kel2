// Salin berkas ini menjadi config.h dan isi nilainya. config.h tidak boleh di-commit.
#pragma once

// WiFi
#define WIFI_SSID "nama-wifi"
#define WIFI_PASS "password-wifi"

// Server
#define WS_HOST "iot.contoh.my.id"
#define WS_PORT 443
#define WS_PATH "/ws/node"
#define WS_USE_TLS true            // false hanya untuk uji di LAN

// Token node (ditampilkan sekali saat node dibuat di halaman Setting)
#define NODE_TOKEN "tempel-token-node-di-sini"

// Versi firmware yang dilaporkan di pesan hello
#define FW_VERSION "0.1.0"

// Heartbeat WebSocket (ms): interval ping, batas tunggu pong, jumlah gagal sebelum putus
#define WS_PING_MS 15000
#define WS_PONG_TIMEOUT_MS 3000
#define WS_PONG_FAILS 2

// Interval telemetri bawaan (ms). Server dapat mengubahnya lewat hello_ack.
#define TELEMETRY_INTERVAL_MS 10000

// Pin (sesuaikan dengan rangkaian)
#define PIN_RELAY_1 26
#define PIN_RELAY_2 27
#define PIN_PZEM_RX 16
#define PIN_PZEM_TX 17
