// Lampu otomatis ESP32-C3 — PIR + jadwal + kontrol manual lewat MQTT.
//
// Logika lampu berjalan LOKAL di ESP, jadi tetap bekerja walau WiFi/broker mati.
// Server hanya mengirim perintah manual dan jadwal.
//
// Mode:
//   auto   : lampu ON jika (jam sekarang dalam jadwal) DAN (ada gerakan dalam DEFAULT_HOLD_S terakhir)
//   manual : lampu mengikuti perintah {"action":"set","on":true|false}
//   kembali ke auto dengan perintah {"action":"auto"}; reboot juga kembali ke auto.

#include <Arduino.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <time.h>

#include "config.h"

#if MQTT_USE_TLS
static WiFiClientSecure net;
#else
static WiFiClient net;
#endif
static PubSubClient mqtt(net);
static Preferences prefs;

static char tTelemetry[64], tStatus[64], tCmd[64], tAck[64], tConfig[64];

struct Settings {
  uint16_t startMin;  // menit sejak 00:00
  uint16_t endMin;
  uint16_t holdS;
};
static Settings cfg = {DEFAULT_ON_MIN, DEFAULT_OFF_MIN, DEFAULT_HOLD_S};

static bool manualMode = false;
static bool manualOn = false;
static bool lampOn = false;
static bool motionNow = false;
static bool everMotion = false;
static bool dirty = true;  // true = kirim telemetri secepatnya
static uint32_t lastMotionMs = 0;
static uint32_t seqNo = 0;
static uint32_t lastTelemetryMs = 0;
static uint32_t lastMqttTryMs = 0;
static uint32_t lastWifiTryMs = 0;

// ---------------------------------------------------------------- util waktu
static bool timeSynced() { return time(nullptr) > 1700000000; }

static int nowMinutes() {
  time_t t = time(nullptr);
  struct tm tmv;
  localtime_r(&t, &tmv);
  return tmv.tm_hour * 60 + tmv.tm_min;
}

// Dalam jadwal? Jika jam belum sinkron NTP, anggap "ya" supaya lampu tetap merespons gerakan.
static bool inWindow() {
  if (!timeSynced()) return true;
  int n = nowMinutes();
  int s = cfg.startMin, e = cfg.endMin;
  if (s == e) return true;  // 24 jam
  if (s < e) return n >= s && n < e;
  return n >= s || n < e;  // melewati tengah malam
}

static bool parseHHMM(const char* s, uint16_t& out) {
  if (!s || strlen(s) != 5 || s[2] != ':') return false;
  if (!isdigit(s[0]) || !isdigit(s[1]) || !isdigit(s[3]) || !isdigit(s[4])) return false;
  int h = (s[0] - '0') * 10 + (s[1] - '0');
  int m = (s[3] - '0') * 10 + (s[4] - '0');
  if (h > 23 || m > 59) return false;
  out = h * 60 + m;
  return true;
}

// ---------------------------------------------------------------- penyimpanan
static void loadPrefs() {
  prefs.begin("lamp", true);
  cfg.startMin = prefs.getUShort("on", DEFAULT_ON_MIN);
  cfg.endMin = prefs.getUShort("off", DEFAULT_OFF_MIN);
  cfg.holdS = prefs.getUShort("hold", DEFAULT_HOLD_S);
  prefs.end();
}

static void savePrefs() {
  prefs.begin("lamp", false);
  prefs.putUShort("on", cfg.startMin);
  prefs.putUShort("off", cfg.endMin);
  prefs.putUShort("hold", cfg.holdS);
  prefs.end();
}

// ---------------------------------------------------------------- relay & logika
static void applyRelay(bool on) {
  digitalWrite(PIN_RELAY, (on != (bool)RELAY_ACTIVE_LOW) ? HIGH : LOW);
}

static bool motionActive() {
  return everMotion && (millis() - lastMotionMs) < (uint32_t)cfg.holdS * 1000UL;
}

static bool desiredLamp() {
  if (manualMode) return manualOn;
  return inWindow() && motionActive();
}

// ---------------------------------------------------------------- MQTT keluar
static void publishTelemetry() {
  if (!mqtt.connected()) return;
  JsonDocument doc;
  doc["fw"] = FW_VERSION;
  doc["seq"] = ++seqNo;
  doc["mode"] = manualMode ? "manual" : "auto";
  doc["rssi"] = WiFi.RSSI();
  JsonObject d = doc["devs"].add<JsonObject>();
  d["id"] = DEV_ID;
  d["on"] = lampOn;
  d["motion"] = motionNow;
  char buf[320];
  size_t n = serializeJson(doc, buf, sizeof(buf));
  mqtt.publish(tTelemetry, reinterpret_cast<const uint8_t*>(buf), n, false);
}

static void publishAck(const char* id, bool ok, const char* err = nullptr) {
  if (!mqtt.connected() || !id || !*id) return;
  JsonDocument doc;
  doc["id"] = id;
  doc["dev"] = DEV_ID;
  doc["ok"] = ok;
  doc["on"] = lampOn;
  if (err) doc["err"] = err;
  char buf[192];
  size_t n = serializeJson(doc, buf, sizeof(buf));
  mqtt.publish(tAck, reinterpret_cast<const uint8_t*>(buf), n, false);
}

// ---------------------------------------------------------------- MQTT masuk
static void handleCmd(JsonDocument& doc) {
  const char* id = doc["id"] | "";
  const char* dev = doc["dev"] | DEV_ID;
  const char* action = doc["action"] | "";

  if (strcmp(dev, DEV_ID) != 0) {
    publishAck(id, false, "unknown_dev");
    return;
  }
  if (strcmp(action, "set") == 0 && doc["on"].is<bool>()) {
    manualMode = true;
    manualOn = doc["on"].as<bool>();
  } else if (strcmp(action, "auto") == 0) {
    manualMode = false;
  } else {
    publishAck(id, false, "bad_cmd");
    return;
  }
  // Terapkan langsung supaya ack melaporkan status terbaru.
  lampOn = desiredLamp();
  applyRelay(lampOn);
  publishAck(id, true);
  dirty = true;
}

static void handleConfig(JsonDocument& doc) {
  Settings next = cfg;
  JsonVariant s = doc["sched"];
  if (!s.isNull()) {
    uint16_t a, b;
    if (parseHHMM(s["on"] | "", a) && parseHHMM(s["off"] | "", b)) {
      next.startMin = a;
      next.endMin = b;
    }
  }
  if (doc["hold"].is<int>()) {
    int h = doc["hold"].as<int>();
    if (h >= 5 && h <= 3600) next.holdS = h;
  }
  // Config retained datang lagi di tiap reconnect: tulis flash hanya bila berubah.
  if (next.startMin != cfg.startMin || next.endMin != cfg.endMin || next.holdS != cfg.holdS) {
    cfg = next;
    savePrefs();
    Serial.printf("config: %02d:%02d-%02d:%02d hold=%ds\n", cfg.startMin / 60, cfg.startMin % 60,
                  cfg.endMin / 60, cfg.endMin % 60, cfg.holdS);
  }
  dirty = true;
}

static void onMessage(char* topic, uint8_t* payload, unsigned int len) {
  JsonDocument doc;
  if (deserializeJson(doc, payload, len)) return;
  if (strcmp(topic, tCmd) == 0) handleCmd(doc);
  else if (strcmp(topic, tConfig) == 0) handleConfig(doc);
}

// ---------------------------------------------------------------- koneksi
static void connectMqtt() {
  // username = NODE_ID: ACL broker membatasi node hanya ke topik iot/<NODE_ID>/...
  // Last Will: broker menerbitkan "offline" (retained) bila koneksi putus tiba-tiba.
  if (!mqtt.connect(NODE_ID, NODE_ID, MQTT_PASS, tStatus, 1, true, "offline")) {
    Serial.printf("mqtt gagal, rc=%d\n", mqtt.state());
    return;
  }
  Serial.println("mqtt terhubung");
  mqtt.subscribe(tCmd, 1);
  mqtt.subscribe(tConfig, 1);
  mqtt.publish(tStatus, "online", true);
  dirty = true;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELAY, OUTPUT);
  pinMode(PIN_PIR, INPUT);
  applyRelay(false);
  loadPrefs();

  snprintf(tTelemetry, sizeof(tTelemetry), "%s/%s/telemetry", MQTT_BASE_TOPIC, NODE_ID);
  snprintf(tStatus, sizeof(tStatus), "%s/%s/status", MQTT_BASE_TOPIC, NODE_ID);
  snprintf(tCmd, sizeof(tCmd), "%s/%s/cmd", MQTT_BASE_TOPIC, NODE_ID);
  snprintf(tAck, sizeof(tAck), "%s/%s/ack", MQTT_BASE_TOPIC, NODE_ID);
  snprintf(tConfig, sizeof(tConfig), "%s/%s/config", MQTT_BASE_TOPIC, NODE_ID);

#if MQTT_USE_TLS
#if MQTT_INSECURE
  net.setInsecure();
#else
  net.setCACert(MQTT_CA_CERT);
#endif
#endif
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(512);
  mqtt.setKeepAlive(30);
  mqtt.setSocketTimeout(4);

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  configTime(TZ_OFFSET_S, 0, "pool.ntp.org", "time.google.com");

  Serial.printf("node %s siap, jadwal %02d:%02d-%02d:%02d\n", NODE_ID, cfg.startMin / 60,
                cfg.startMin % 60, cfg.endMin / 60, cfg.endMin % 60);
}

void loop() {
  uint32_t now = millis();

  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastWifiTryMs > 15000) {
      lastWifiTryMs = now;
      WiFi.reconnect();
    }
  } else if (!mqtt.connected()) {
    if (now - lastMqttTryMs > 5000) {
      lastMqttTryMs = now;
      connectMqtt();
    }
  } else {
    mqtt.loop();
  }

  // Logika lampu selalu jalan, tidak bergantung koneksi.
  motionNow = digitalRead(PIN_PIR) == HIGH;
  if (motionNow) {
    lastMotionMs = now;
    everMotion = true;
  }
  bool want = desiredLamp();
  if (want != lampOn) {
    lampOn = want;
    applyRelay(lampOn);
    dirty = true;
  }

  if (dirty || now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
    publishTelemetry();
    lastTelemetryMs = now;
    dirty = false;
  }
  delay(20);
}
