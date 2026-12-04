/*
 * iot-kel2 — ESP32-C3 (Arduino IDE)
 * Protokol: iot/<NODE_ID>/{telemetry,status,ack,cmd,config}
 * Broker TLS: dewa.nbil.my.id:8883
 *
 * UJI: SAFE_MODE=1 → Serial only, GPIO relay TIDAK di-drive.
 * Library: PubSubClient. Board: ESP32C3 Dev Module, USB CDC On Boot=Enabled.
 * Serial Monitor 115200.
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <time.h>
#include <string.h>
#include <ctype.h>

// ===================== KONFIG — ISI SENDIRI =====================
const char* WIFI_SSID = "OXXY HOME";
const char* WIFI_PASS = "Pemalang";

const char* NODE_ID    = "lampu1";
const char* DEV_ID     = "lampu";
const char* FW_VERSION = "0.3.0-safe";

const char* MQTT_HOST = "dewa.nbil.my.id";
const int   MQTT_PORT = 8883;
// Uji: iotadmin. Produksi: user=NODE_ID + password node di mosquitto passwd.
const char* MQTT_USER = "iotadmin";
const char* MQTT_PASS = "12345678";

#define SAFE_MODE 1          // 1=Serial only, 0=drive relay
#define MQTT_VERIFY_CA 1     // 1=ISRG Root X1, 0=setInsecure (uji saja)
#define SIMULATE_MOTION_MS 0 // >0 = pulse motion simulasi tanpa PIR

const int PIN_RELAY = 4;
const int PIN_PIR   = 5;
const bool RELAY_ACTIVE_LOW = false;

const char* MQTT_BASE = "iot";
const uint32_t TELEMETRY_MS = 15000;
const int TZ_OFFSET_S = 7 * 3600;

uint16_t schedOnMin  = 18 * 60;
uint16_t schedOffMin = 6 * 60;
uint16_t holdS       = 60;

const char* ROOT_CA = R"EOF(
-----BEGIN CERTIFICATE-----
MIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw
TzELMAkGA1UEBhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2Vh
cmNoIEdyb3VwMRUwEwYDVQQDEwxJU1JHIFJvb3QgWDEwHhcNMTUwNjA0MTEwNDM4
WhcNMzUwNjA0MTEwNDM4WjBPMQswCQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJu
ZXQgU2VjdXJpdHkgUmVzZWFyY2ggR3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBY
MTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAK3oJHP0FDfzm54rVygc
h77ct984kIxuPOZXoHj3dcKi/vVqbvYATyjb3miGbESTtrFj/RQSa78f0uoxmyF+
0TM8ukj13Xnfs7j/EvEhmkvBioZxaUpmZmyPfjxwv60pIgbz5MDmgK7iS4+3mX6U
A5/TR5d8mUgjU+g4rk8Kb4Mu0UlXjIB0ttov0DiNewNwIRt18jA8+o+u3dpjq+sW
T8KOEUt+zwvo/7V3LvSye0rgTBIlDHCNAymg4VMk7BPZ7hm/ELNKjD+Jo2FR3qyH
B5T0Y3HsLuJvW5iB4YlcNHlsdu87kGJ55tukmi8mxdAQ4Q7e2RCOFvu396j3x+UC
B5iPNgiV5+I3lg02dZ77DnKxHZu8A/lJBdiB3QW0KtZB6awBdpUKD9jf1b0SHzUv
KBds0pjBqAlkd25HN7rOrFleaJ1/ctaJxQZBKT5ZPt0m9STJEadao0xAH0ahmbWn
OlFuhjuefXKnEgV4We0+UXgVCwOPjdAvBbI+e0ocS3MFEvzG6uBQE3xDk3SzynTn
jh8BCNAw1FtxNrQHusEwMFxIt4I7mKZ9YIqioymCzLq9gwQbooMDQaHWBfEbwrbw
qHyGO0aoSCqI3Haadr8faqU9GY/rOPNk3sgrDQoo//fb4hVC1CLQJ13hef4Y53CI
rU7m2Ys6xt0nUW7/vGT1M0NPAgMBAAGjQjBAMA4GA1UdDwEB/wQEAwIBBjAPBgNV
HRMBAf8EBTADAQH/MB0GA1UdDgQWBBR5tFnme7bl5AFzgAiIyBpY9umbbjANBgkq
hkiG9w0BAQsFAAOCAgEAVR9YqbyyqFDQDLHYGmkgJykIrGF1XIpu+ILlaS/V9lZL
ubhzEFnTIZd+50xx+7LSYK05qAvqFyFWhfFQDlnrzuBZ6brJFe+GnY+EgPbk6ZGQ
3BebYhtF8GaV0nxvwuo77x/Py9auJ/GpsMiu/X1+mvoiBOv/2X/qkSsisRcOj/KK
NFtY2PwByVS5uCbMiogziUwthDyC3+6WVwW6LLv3xLfHTjuCvjHIInNzktHCgKQ5
ORAzI4JMPJ+GslWYHb4phowim57iaztXOoJwTdwJx4nLCgdNbOhdjsnvzqvHu7Ur
TkXWStAmzOVyyghqpZXjFaH3pO3JLF+l+/+sKAIuvtd7u+Nxe5AW0wdeRlN8NwdC
jNPElpzVmbUq4JUagEiuTDkHzsxHpFKVK7q4+63SM1N95R1NbdWhscdCb+ZAJzVc
oyi3B43njTOQ5yOf+1CceWxG1bQVs5ZufpsMljq4Ui0/1lvh+wjChP4kqKOJ2qxq
4RgqsahDYVvTH9w7jXbyLeiNdd8XM2w9U/t7y0Ff/9yi0GE44Za4rF2LN9d11TPA
mRGunUHBcnWEvgJBQl9nJEiU0Zsnvgc/ubhPgXRR4Xq37Z0j4r7g1SgEEzwxA57d
emyPxgcYxn/eR44/KJ4EBs+lVDR3veyJm+kXQ99b21/+jh5Xos1AnX5iItreGCc=
-----END CERTIFICATE-----
)EOF";

WiFiClientSecure tlsClient;
PubSubClient mqtt(tlsClient);

char tTelemetry[64], tStatus[64], tCmd[64], tAck[64], tConfig[64];

bool manualMode = false;
bool manualOn = false;
bool lampOn = false;
bool motionNow = false;
bool everMotion = false;
bool dirty = true;
uint32_t lastMotionMs = 0;
uint32_t seqNo = 0;
uint32_t lastTelemetryMs = 0;
uint32_t lastMqttTryMs = 0;
uint32_t lastWifiTryMs = 0;
uint32_t lastSimMotionMs = 0;

bool timeSynced() { return time(nullptr) > 1700000000; }

int nowMinutes() {
  time_t t = time(nullptr);
  struct tm tmv;
  localtime_r(&t, &tmv);
  return tmv.tm_hour * 60 + tmv.tm_min;
}

bool inWindow() {
  if (!timeSynced()) return true;
  int n = nowMinutes();
  if (schedOnMin == schedOffMin) return true;
  if (schedOnMin < schedOffMin) return n >= schedOnMin && n < schedOffMin;
  return n >= schedOnMin || n < schedOffMin;
}

bool motionActive() {
  return everMotion && (millis() - lastMotionMs) < (uint32_t)holdS * 1000UL;
}

bool desiredLamp() {
  if (manualMode) return manualOn;
  return inWindow() && motionActive();
}

void applyRelay(bool on) {
#if SAFE_MODE
  Serial.printf("[SAFE] relay would be %s (GPIO %d not driven)\n", on ? "ON" : "OFF", PIN_RELAY);
#else
  digitalWrite(PIN_RELAY, (on != RELAY_ACTIVE_LOW) ? HIGH : LOW);
  Serial.printf("relay %s\n", on ? "ON" : "OFF");
#endif
}

bool jsonGetStr(const char* json, const char* key, char* out, size_t outLen) {
  char pat[48];
  snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat);
  if (!p) return false;
  p = strchr(p + strlen(pat), ':');
  if (!p) return false;
  p++;
  while (*p == ' ' || *p == '\t') p++;
  if (*p != '"') return false;
  p++;
  size_t i = 0;
  while (*p && *p != '"' && i + 1 < outLen) out[i++] = *p++;
  out[i] = 0;
  return true;
}

bool jsonHasTrue(const char* json, const char* key) {
  char pat[48];
  snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat);
  if (!p) return false;
  p = strchr(p + strlen(pat), ':');
  if (!p) return false;
  p++;
  while (*p == ' ' || *p == '\t') p++;
  return strncmp(p, "true", 4) == 0;
}

bool jsonHasFalse(const char* json, const char* key) {
  char pat[48];
  snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat);
  if (!p) return false;
  p = strchr(p + strlen(pat), ':');
  if (!p) return false;
  p++;
  while (*p == ' ' || *p == '\t') p++;
  return strncmp(p, "false", 5) == 0;
}

int jsonGetInt(const char* json, const char* key, int def) {
  char pat[48];
  snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat);
  if (!p) return def;
  p = strchr(p + strlen(pat), ':');
  if (!p) return def;
  p++;
  while (*p == ' ' || *p == '\t') p++;
  if (*p == '"') p++;
  return atoi(p);
}

bool parseHHMM(const char* s, uint16_t& out) {
  if (!s || strlen(s) != 5 || s[2] != ':') return false;
  if (!isdigit((unsigned char)s[0]) || !isdigit((unsigned char)s[1]) ||
      !isdigit((unsigned char)s[3]) || !isdigit((unsigned char)s[4])) return false;
  int h = (s[0] - '0') * 10 + (s[1] - '0');
  int m = (s[3] - '0') * 10 + (s[4] - '0');
  if (h > 23 || m > 59) return false;
  out = h * 60 + m;
  return true;
}

void publishStatus(const char* s) {
  if (!mqtt.connected()) return;
  mqtt.publish(tStatus, s, true);
  Serial.printf(">> status %s\n", s);
}

void publishTelemetry() {
  if (!mqtt.connected()) return;
  char buf[280];
  snprintf(buf, sizeof(buf),
    "{\"fw\":\"%s\",\"seq\":%lu,\"mode\":\"%s\",\"rssi\":%d,"
    "\"devs\":[{\"id\":\"%s\",\"on\":%s,\"motion\":%s}]}",
    FW_VERSION, (unsigned long)(++seqNo),
    manualMode ? "manual" : "auto", (int)WiFi.RSSI(), DEV_ID,
    lampOn ? "true" : "false", motionNow ? "true" : "false");
  if (mqtt.publish(tTelemetry, buf, false))
    Serial.printf(">> telemetry seq=%lu on=%d mode=%s rssi=%d\n",
      (unsigned long)seqNo, lampOn, manualMode ? "manual" : "auto", (int)WiFi.RSSI());
  else
    Serial.println("!! publish telemetry gagal");
}

void publishAck(const char* id, bool ok, const char* err = nullptr) {
  if (!mqtt.connected() || !id || !id[0]) return;
  char buf[192];
  if (err)
    snprintf(buf, sizeof(buf),
      "{\"id\":\"%s\",\"dev\":\"%s\",\"ok\":%s,\"on\":%s,\"err\":\"%s\"}",
      id, DEV_ID, ok ? "true" : "false", lampOn ? "true" : "false", err);
  else
    snprintf(buf, sizeof(buf),
      "{\"id\":\"%s\",\"dev\":\"%s\",\"ok\":%s,\"on\":%s}",
      id, DEV_ID, ok ? "true" : "false", lampOn ? "true" : "false");
  mqtt.publish(tAck, buf, false);
  Serial.printf(">> ack id=%s ok=%d\n", id, ok);
}

void handleCmdJson(const char* json) {
  char id[40] = {0}, dev[40] = {0}, action[16] = {0};
  jsonGetStr(json, "id", id, sizeof(id));
  if (!jsonGetStr(json, "dev", dev, sizeof(dev))) strncpy(dev, DEV_ID, sizeof(dev) - 1);
  jsonGetStr(json, "action", action, sizeof(action));
  Serial.printf("<< cmd id=%s dev=%s action=%s\n", id, dev, action);
  if (strcmp(dev, DEV_ID) != 0) { publishAck(id, false, "unknown_dev"); return; }
  if (strcmp(action, "set") == 0) {
    if (jsonHasTrue(json, "on")) { manualMode = true; manualOn = true; }
    else if (jsonHasFalse(json, "on")) { manualMode = true; manualOn = false; }
    else { publishAck(id, false, "bad_cmd"); return; }
  } else if (strcmp(action, "auto") == 0) {
    manualMode = false;
  } else {
    publishAck(id, false, "bad_cmd");
    return;
  }
  bool want = desiredLamp();
  if (want != lampOn) { lampOn = want; applyRelay(lampOn); }
  publishAck(id, true);
  dirty = true;
}

void handleConfigJson(const char* json) {
  const char* onp = strstr(json, "\"on\"");
  const char* offp = strstr(json, "\"off\"");
  char onStr[8] = {0}, offStr[8] = {0};
  if (onp) {
    const char* q = strchr(onp, ':');
    if (q) { q++; while (*q == ' ' || *q == '"') q++; strncpy(onStr, q, 5); onStr[5] = 0; }
  }
  if (offp) {
    const char* q = strchr(offp, ':');
    if (q) { q++; while (*q == ' ' || *q == '"') q++; strncpy(offStr, q, 5); offStr[5] = 0; }
  }
  uint16_t a, b;
  if (parseHHMM(onStr, a) && parseHHMM(offStr, b)) {
    schedOnMin = a; schedOffMin = b;
    Serial.printf("config sched %s-%s\n", onStr, offStr);
  }
  int h = jsonGetInt(json, "hold", -1);
  if (h >= 5 && h <= 3600) { holdS = (uint16_t)h; Serial.printf("config hold=%ds\n", holdS); }
  dirty = true;
}

void onMessage(char* topic, byte* payload, unsigned int length) {
  char buf[512];
  if (length >= sizeof(buf)) length = sizeof(buf) - 1;
  memcpy(buf, payload, length);
  buf[length] = 0;
  Serial.printf("<< topic %s (%u byte)\n", topic, length);
  Serial.println(buf);
  if (strcmp(topic, tCmd) == 0) handleCmdJson(buf);
  else if (strcmp(topic, tConfig) == 0) handleConfigJson(buf);
}

bool connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return true;
  Serial.println("WiFi connecting...");
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) { delay(500); Serial.print("."); }
  Serial.println();
  if (WiFi.status() != WL_CONNECTED) {
    Serial.printf("WiFi FAIL status=%d\n", WiFi.status());
    return false;
  }
  Serial.print("WiFi OK IP=");
  Serial.println(WiFi.localIP());
  return true;
}

bool syncTime() {
  configTime(TZ_OFFSET_S, 0, "time.google.com", "pool.ntp.org", "time.cloudflare.com");
  Serial.println("NTP sync...");
  for (int i = 0; i < 40; i++) {
    time_t now = time(nullptr);
    if (now > 1700000000) {
      struct tm ti;
      localtime_r(&now, &ti);
      Serial.printf("NTP OK %04d-%02d-%02d %02d:%02d:%02d\n",
        ti.tm_year + 1900, ti.tm_mon + 1, ti.tm_mday, ti.tm_hour, ti.tm_min, ti.tm_sec);
      return true;
    }
    Serial.print(".");
    delay(1000);
  }
  Serial.println("\nNTP FAIL");
  return false;
}

void connectMqtt() {
#if MQTT_VERIFY_CA
  if (!timeSynced()) { Serial.println("MQTT tunggu NTP..."); return; }
#endif
  Serial.println("MQTT connecting...");
  if (mqtt.connect(NODE_ID, MQTT_USER, MQTT_PASS, tStatus, 1, true, "offline")) {
    Serial.println("MQTT OK");
    mqtt.subscribe(tCmd, 1);
    mqtt.subscribe(tConfig, 1);
    publishStatus("online");
    dirty = true;
  } else {
    Serial.printf("MQTT FAIL state=%d\n", mqtt.state());
  }
}

void setup() {
  Serial.begin(115200);
  delay(800);
  Serial.println();
  Serial.println("========================================");
  Serial.println(" iot-kel2 ESP32-C3  FW " + String(FW_VERSION));
  Serial.printf(" NODE_ID=%s  DEV_ID=%s\n", NODE_ID, DEV_ID);
  Serial.printf(" SAFE_MODE=%d  (1=serial only, no relay)\n", SAFE_MODE);
  Serial.println("========================================");

#if !SAFE_MODE
  pinMode(PIN_RELAY, OUTPUT);
#endif
  pinMode(PIN_PIR, INPUT);
  applyRelay(false);

  snprintf(tTelemetry, sizeof(tTelemetry), "%s/%s/telemetry", MQTT_BASE, NODE_ID);
  snprintf(tStatus, sizeof(tStatus), "%s/%s/status", MQTT_BASE, NODE_ID);
  snprintf(tCmd, sizeof(tCmd), "%s/%s/cmd", MQTT_BASE, NODE_ID);
  snprintf(tAck, sizeof(tAck), "%s/%s/ack", MQTT_BASE, NODE_ID);
  snprintf(tConfig, sizeof(tConfig), "%s/%s/config", MQTT_BASE, NODE_ID);
  Serial.printf("topics:\n  %s\n  %s\n  %s\n  %s\n  %s\n",
    tTelemetry, tStatus, tCmd, tAck, tConfig);

#if MQTT_VERIFY_CA
  tlsClient.setCACert(ROOT_CA);
#else
  tlsClient.setInsecure();
  Serial.println("WARN: MQTT_VERIFY_CA=0");
#endif

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(512);
  mqtt.setKeepAlive(30);
  mqtt.setSocketTimeout(5);

  WiFi.mode(WIFI_STA);
  int n = WiFi.scanNetworks();
  Serial.printf("WiFi scan: %d AP\n", n);
  for (int i = 0; i < n && i < 8; i++)
    Serial.printf("  %s (%d dBm)\n", WiFi.SSID(i).c_str(), WiFi.RSSI(i));

  if (!connectWiFi()) return;
  if (!syncTime()) Serial.println("Lanjut tanpa NTP...");
  connectMqtt();
}

void loop() {
  uint32_t now = millis();
  if (WiFi.status() != WL_CONNECTED) {
    if (now - lastWifiTryMs > 10000) {
      lastWifiTryMs = now;
      Serial.println("WiFi reconnect...");
      connectWiFi();
    }
    delay(200);
    return;
  }
  if (!mqtt.connected()) {
    if (now - lastMqttTryMs > 5000) {
      lastMqttTryMs = now;
      connectMqtt();
    }
  } else {
    mqtt.loop();
  }

#if SIMULATE_MOTION_MS > 0
  if (now - lastSimMotionMs >= SIMULATE_MOTION_MS) {
    lastSimMotionMs = now;
    motionNow = true;
    lastMotionMs = now;
    everMotion = true;
    Serial.println("[sim] motion pulse");
  } else {
    motionNow = false;
  }
#else
  motionNow = digitalRead(PIN_PIR) == HIGH;
  if (motionNow) { lastMotionMs = now; everMotion = true; }
#endif

  bool want = desiredLamp();
  if (want != lampOn) {
    lampOn = want;
    applyRelay(lampOn);
    dirty = true;
  }

  if (dirty || (now - lastTelemetryMs >= TELEMETRY_MS)) {
    publishTelemetry();
    lastTelemetryMs = now;
    dirty = false;
  }
  delay(20);
}
