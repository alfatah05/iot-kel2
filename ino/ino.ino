/*
 * iot-kel2 ESP32-C3 — FW 0.5.0
 * Multi-jadwal, bypass, dimming (TRIAC + opto), fade, PIR
 * SAFE_MODE=1: semua output hanya Serial (pakai data real dari app)
 * SAFE_MODE=0: hardware aktif (opto trigger TRIAC + baca H11AA1)
 * Butuh file root_ca.h di folder yang sama.
 *
 * CLAIM_PIN: PIN untuk claim node di web. Hanya orang yang flash firmware ini yang tahu.
 * Node tidak mengirim PIN ke broker. User memasukkan PIN yang sama di Settings → Claim node.
 */
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <time.h>
#include <string.h>
#include <ctype.h>
#include "root_ca.h"

const char* WIFI_SSID = "OXXY HOME";
const char* WIFI_PASS = "Pemalang";
const char* NODE_ID = "lampu1";
const char* DEV_ID = "lampu";
const char* FW_VERSION = "0.5.0";
const char* MQTT_HOST = "dewa.nbil.my.id";
const int MQTT_PORT = 8883;
const char* MQTT_USER = "iotadmin";
const char* MQTT_PASS = "12345678";

// PIN untuk claim node di web. Ganti sebelum flash.
const char* CLAIM_PIN = "123456";

#define SAFE_MODE 1
#define MQTT_VERIFY_CA 1
#define SIMULATE_MOTION_MS 0
#define MAX_SCHEDULES 6

// Pin hardware (sesuaikan dengan board kamu)
const int PIN_OPTO = 4;       // trigger optocoupler → gate TRIAC
const int PIN_ZC = 6;         // output H11AA1 (zero-cross feedback)
const int PIN_PIR = 5;        // PIR sensor
const bool OPTO_ACTIVE_HIGH = true;

const char* MQTT_BASE = "iot";
const uint32_t TELEMETRY_MS = 15000;
const int TZ_OFFSET_S = 7 * 3600;

struct Schedule { uint16_t onMin; uint16_t offMin; bool enabled; bool used; };
Schedule schedules[MAX_SCHEDULES];
uint8_t scheduleCount = 1;
uint16_t holdS = 60;
float ratedWatt = 12.0f;

// Dimming
uint8_t targetBrightness = 100;   // 0-100 %
uint8_t currentBrightness = 0;
uint16_t fadeMs = 0;              // 0 = langsung, >0 = durasi fade
bool fading = false;
uint32_t fadeStartMs = 0;
uint8_t fadeFrom = 0;
uint8_t fadeTo = 0;

WiFiClientSecure tlsClient;
PubSubClient mqtt(tlsClient);
char tTelemetry[64], tStatus[64], tCmd[64], tAck[64], tConfig[64];

bool manualMode = false;
bool manualOn = false;
bool lampOn = false;
bool motionNow = false;
bool everMotion = false;
bool dirty = true;
uint32_t lastMotionMs = 0, seqNo = 0, lastTelemetryMs = 0;
uint32_t lastMqttTryMs = 0, lastWifiTryMs = 0, lastSimMotionMs = 0;
uint32_t totalOnMs = 0, onSinceMs = 0;
bool onTimerActive = false;

void defaultSchedules() {
  schedules[0] = {18 * 60, 6 * 60, true, true};
  scheduleCount = 1;
  for (int i = 1; i < MAX_SCHEDULES; i++) schedules[i].used = false;
}
bool timeSynced() { return time(nullptr) > 1700000000; }
int nowMinutes() {
  time_t t = time(nullptr); struct tm tmv; localtime_r(&t, &tmv);
  return tmv.tm_hour * 60 + tmv.tm_min;
}
bool windowMatch(uint16_t onM, uint16_t offM, int n) {
  if (onM == offM) return true;
  if (onM < offM) return n >= onM && n < offM;
  return n >= onM || n < offM;
}
bool inAnySchedule() {
  if (!timeSynced()) return true;
  int n = nowMinutes(); bool any = false;
  for (int i = 0; i < MAX_SCHEDULES; i++) {
    if (!schedules[i].used || !schedules[i].enabled) continue;
    any = true;
    if (windowMatch(schedules[i].onMin, schedules[i].offMin, n)) return true;
  }
  return !any;
}
bool motionActive() {
  return everMotion && (millis() - lastMotionMs) < (uint32_t)holdS * 1000UL;
}
bool desiredLamp() {
  if (manualMode) return manualOn;
  return inAnySchedule() && motionActive();
}
void trackOnTime(bool on) {
  uint32_t now = millis();
  if (on && !onTimerActive) { onSinceMs = now; onTimerActive = true; }
  else if (!on && onTimerActive) { totalOnMs += (now - onSinceMs); onTimerActive = false; }
}
uint32_t currentOnMs() {
  uint32_t t = totalOnMs;
  if (onTimerActive) t += (millis() - onSinceMs);
  return t;
}

// Hardware: set brightness 0-100. SAFE_MODE hanya Serial.
void hwSetBrightness(uint8_t pct) {
  if (pct > 100) pct = 100;
#if SAFE_MODE
  Serial.printf("[SAFE] brightness=%u%% fade=%ums (opto GPIO%d, zc GPIO%d)\n",
                pct, fadeMs, PIN_OPTO, PIN_ZC);
#else
  // Phase-control sederhana: duty via delay setelah zero-cross (skeleton)
  // Untuk produksi, ganti dengan interrupt zero-cross + timer.
  if (pct == 0) {
    digitalWrite(PIN_OPTO, OPTO_ACTIVE_HIGH ? LOW : HIGH);
  } else if (pct >= 100) {
    digitalWrite(PIN_OPTO, OPTO_ACTIVE_HIGH ? HIGH : LOW);
  } else {
    // Placeholder phase angle: semakin kecil pct, semakin lama delay setelah ZC
    // (implementasi nyata butuh ISR pada PIN_ZC)
    digitalWrite(PIN_OPTO, OPTO_ACTIVE_HIGH ? HIGH : LOW);
  }
  Serial.printf("hw brightness=%u%%\n", pct);
#endif
}

void startFade(uint8_t to) {
  if (fadeMs == 0 || to == currentBrightness) {
    currentBrightness = to;
    hwSetBrightness(to);
    fading = false;
    return;
  }
  fadeFrom = currentBrightness;
  fadeTo = to;
  fadeStartMs = millis();
  fading = true;
  Serial.printf("fade %u%% → %u%% in %ums\n", fadeFrom, fadeTo, fadeMs);
}

void updateFade() {
  if (!fading) return;
  uint32_t elapsed = millis() - fadeStartMs;
  if (elapsed >= fadeMs) {
    currentBrightness = fadeTo;
    hwSetBrightness(currentBrightness);
    fading = false;
    return;
  }
  float t = (float)elapsed / (float)fadeMs;
  uint8_t val = fadeFrom + (uint8_t)((fadeTo - fadeFrom) * t);
  if (val != currentBrightness) {
    currentBrightness = val;
    hwSetBrightness(currentBrightness);
  }
}

void applyLamp(bool on) {
  trackOnTime(on);
  uint8_t target = on ? targetBrightness : 0;
  startFade(target);
}

bool jsonGetStr(const char* json, const char* key, char* out, size_t outLen) {
  char pat[48]; snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat); if (!p) return false;
  p = strchr(p + strlen(pat), ':'); if (!p) return false; p++;
  while (*p == ' ' || *p == '\t') p++;
  if (*p != '"') return false; p++;
  size_t i = 0; while (*p && *p != '"' && i + 1 < outLen) out[i++] = *p++;
  out[i] = 0; return true;
}
bool jsonHasTrue(const char* json, const char* key) {
  char pat[48]; snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat); if (!p) return false;
  p = strchr(p + strlen(pat), ':'); if (!p) return false; p++;
  while (*p == ' ' || *p == '\t') p++; return strncmp(p, "true", 4) == 0;
}
bool jsonHasFalse(const char* json, const char* key) {
  char pat[48]; snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat); if (!p) return false;
  p = strchr(p + strlen(pat), ':'); if (!p) return false; p++;
  while (*p == ' ' || *p == '\t') p++; return strncmp(p, "false", 5) == 0;
}
int jsonGetInt(const char* json, const char* key, int def) {
  char pat[48]; snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat); if (!p) return def;
  p = strchr(p + strlen(pat), ':'); if (!p) return def; p++;
  while (*p == ' ' || *p == '\t') p++; if (*p == '"') p++; return atoi(p);
}
float jsonGetFloat(const char* json, const char* key, float def) {
  char pat[48]; snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(json, pat); if (!p) return def;
  p = strchr(p + strlen(pat), ':'); if (!p) return def; p++;
  while (*p == ' ' || *p == '\t') p++; return atof(p);
}
bool parseHHMM(const char* s, uint16_t& out) {
  if (!s || strlen(s) < 5 || s[2] != ':') return false;
  if (!isdigit((unsigned char)s[0]) || !isdigit((unsigned char)s[1]) ||
      !isdigit((unsigned char)s[3]) || !isdigit((unsigned char)s[4])) return false;
  int h = (s[0]-'0')*10+(s[1]-'0'), m = (s[3]-'0')*10+(s[4]-'0');
  if (h > 23 || m > 59) return false; out = h * 60 + m; return true;
}
void publishStatus(const char* s) {
  if (!mqtt.connected()) return;
  mqtt.publish(tStatus, s, true);
  Serial.printf(">> status %s\n", s);
}
void publishTelemetry() {
  if (!mqtt.connected()) return;
  uint32_t onS = currentOnMs() / 1000UL;
  char buf[420];
  snprintf(buf, sizeof(buf),
    "{\"fw\":\"%s\",\"seq\":%lu,\"mode\":\"%s\",\"rssi\":%d,"
    "\"devs\":[{\"id\":\"%s\",\"on\":%s,\"motion\":%s,\"w\":%.1f,\"on_s\":%lu,"
    "\"bri\":%u,\"fade\":%u}]}",
    FW_VERSION, (unsigned long)(++seqNo), manualMode ? "manual" : "auto", (int)WiFi.RSSI(), DEV_ID,
    lampOn ? "true" : "false", motionNow ? "true" : "false", ratedWatt, (unsigned long)onS,
    currentBrightness, fadeMs);
  mqtt.publish(tTelemetry, buf, false);
  Serial.printf(">> telem on=%d bri=%u fade=%u mode=%s\n", lampOn, currentBrightness, fadeMs, manualMode?"manual":"auto");
}
void publishAck(const char* id, bool ok, const char* err = nullptr) {
  if (!mqtt.connected() || !id || !id[0]) return;
  char buf[192];
  if (err) snprintf(buf, sizeof(buf), "{\"id\":\"%s\",\"dev\":\"%s\",\"ok\":%s,\"on\":%s,\"err\":\"%s\"}", id, DEV_ID, ok?"true":"false", lampOn?"true":"false", err);
  else snprintf(buf, sizeof(buf), "{\"id\":\"%s\",\"dev\":\"%s\",\"ok\":%s,\"on\":%s}", id, DEV_ID, ok?"true":"false", lampOn?"true":"false");
  mqtt.publish(tAck, buf, false);
}
void handleCmdJson(const char* json) {
  char id[40]={0}, dev[40]={0}, action[16]={0};
  jsonGetStr(json, "id", id, sizeof(id));
  if (!jsonGetStr(json, "dev", dev, sizeof(dev))) strncpy(dev, DEV_ID, sizeof(dev)-1);
  jsonGetStr(json, "action", action, sizeof(action));
  Serial.printf("<< cmd %s %s\n", action, id);
  if (strcmp(dev, DEV_ID) != 0) { publishAck(id, false, "unknown_dev"); return; }
  if (strcmp(action, "set") == 0) {
    if (jsonHasTrue(json, "on")) { manualMode = true; manualOn = true; }
    else if (jsonHasFalse(json, "on")) { manualMode = true; manualOn = false; }
    else { publishAck(id, false, "bad_cmd"); return; }
  } else if (strcmp(action, "auto") == 0) { manualMode = false; }
  else { publishAck(id, false, "bad_cmd"); return; }
  bool want = desiredLamp();
  if (want != lampOn) { lampOn = want; applyLamp(lampOn); }
  publishAck(id, true); dirty = true;
}
void parseSchedules(const char* json) {
  const char* p = strstr(json, "\"schedules\"");
  if (!p) {
    const char* onp = strstr(json, "\"on\""); const char* offp = strstr(json, "\"off\"");
    char onStr[8]={0}, offStr[8]={0};
    if (onp) { const char* q = strchr(onp, ':'); if (q) { q++; while (*q==' '||*q=='"') q++; strncpy(onStr, q, 5); onStr[5]=0; } }
    if (offp) { const char* q = strchr(offp, ':'); if (q) { q++; while (*q==' '||*q=='"') q++; strncpy(offStr, q, 5); offStr[5]=0; } }
    uint16_t a,b; if (parseHHMM(onStr,a)&&parseHHMM(offStr,b)) {
      for (int i=0;i<MAX_SCHEDULES;i++) schedules[i].used=false;
      schedules[0]={a,b,true,true}; scheduleCount=1;
      Serial.printf("config legacy sched %s-%s\n", onStr, offStr);
    }
    return;
  }
  for (int i=0;i<MAX_SCHEDULES;i++) schedules[i].used=false;
  scheduleCount=0; const char* cur=p;
  while (scheduleCount < MAX_SCHEDULES) {
    const char* onKey = strstr(cur, "\"on\""); if (!onKey) break;
    const char* offKey = strstr(onKey+4, "\"off\""); if (!offKey) break;
    char onStr[8]={0}, offStr[8]={0};
    const char* q = strchr(onKey, ':'); if (q) { q++; while (*q==' '||*q=='"') q++; strncpy(onStr,q,5); onStr[5]=0; }
    q = strchr(offKey, ':'); if (q) { q++; while (*q==' '||*q=='"') q++; strncpy(offStr,q,5); offStr[5]=0; }
    uint16_t a,b; if (!parseHHMM(onStr,a)||!parseHHMM(offStr,b)) { cur=offKey+4; continue; }
    bool en=true;
    const char* nextOn = strstr(offKey+4, "\"on\"");
    const char* enKey = strstr(onKey, "\"enabled\"");
    if (!enKey || (nextOn && enKey>nextOn)) enKey = strstr(onKey, "\"en\"");
    if (enKey && (!nextOn || enKey < nextOn)) {
      const char* v = strchr(enKey, ':');
      if (v) { v++; while (*v==' ') v++; if (strncmp(v,"false",5)==0 || *v=='0') en=false; }
    }
    int idx = scheduleCount++;
    schedules[idx]={a,b,en,true};
    Serial.printf("config sched[%d] %s-%s en=%d\n", idx, onStr, offStr, en);
    cur = offKey+4;
  }
  if (scheduleCount==0) defaultSchedules();
}
void handleConfigJson(const char* json) {
  parseSchedules(json);
  int h = jsonGetInt(json, "hold", -1);
  if (h >= 5 && h <= 3600) { holdS = (uint16_t)h; Serial.printf("config hold=%ds\n", holdS); }
  float w = jsonGetFloat(json, "watt", -1);
  if (w > 0 && w < 5000) { ratedWatt = w; Serial.printf("config watt=%.1f\n", ratedWatt); }

  int bri = jsonGetInt(json, "brightness", -1);
  if (bri >= 0 && bri <= 100) {
    targetBrightness = (uint8_t)bri;
    Serial.printf("config brightness=%u%%\n", targetBrightness);
    if (lampOn) startFade(targetBrightness);
  }
  int fade = jsonGetInt(json, "fadeMs", -1);
  if (fade >= 0 && fade <= 10000) {
    fadeMs = (uint16_t)fade;
    Serial.printf("config fade=%ums\n", fadeMs);
  }
  dirty = true;
}
void onMessage(char* topic, byte* payload, unsigned int length) {
  char buf[768];
  if (length >= sizeof(buf)) length = sizeof(buf)-1;
  memcpy(buf, payload, length); buf[length]=0;
  Serial.printf("<< %s\n", topic); Serial.println(buf);
  if (strcmp(topic, tCmd)==0) handleCmdJson(buf);
  else if (strcmp(topic, tConfig)==0) handleConfigJson(buf);
}
bool connectWiFi() {
  if (WiFi.status()==WL_CONNECTED) return true;
  WiFi.mode(WIFI_STA); WiFi.setAutoReconnect(true); WiFi.setTxPower(WIFI_POWER_8_5dBm);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  for (int i=0;i<40 && WiFi.status()!=WL_CONNECTED;i++) { delay(500); Serial.print("."); }
  Serial.println();
  if (WiFi.status()!=WL_CONNECTED) return false;
  Serial.print("WiFi OK "); Serial.println(WiFi.localIP()); return true;
}
bool syncTime() {
  configTime(TZ_OFFSET_S, 0, "time.google.com", "pool.ntp.org", "time.cloudflare.com");
  for (int i=0;i<40;i++) {
    if (time(nullptr)>1700000000) return true;
    delay(1000);
  }
  return false;
}
void connectMqtt() {
#if MQTT_VERIFY_CA
  if (!timeSynced()) return;
#endif
  if (mqtt.connect(NODE_ID, MQTT_USER, MQTT_PASS, tStatus, 1, true, "offline")) {
    Serial.println("MQTT OK");
    mqtt.subscribe(tCmd, 1); mqtt.subscribe(tConfig, 1);
    publishStatus("online"); dirty = true;
  } else Serial.printf("MQTT FAIL %d\n", mqtt.state());
}
void setup() {
  Serial.begin(115200); delay(800);
  Serial.printf("\n=== iot-kel2 FW %s SAFE_MODE=%d NODE=%s ===\n", FW_VERSION, SAFE_MODE, NODE_ID);
  Serial.printf("CLAIM_PIN=%s  (masukkan ini di web Settings → Claim node)\n", CLAIM_PIN);
  defaultSchedules();
#if !SAFE_MODE
  pinMode(PIN_OPTO, OUTPUT);
  pinMode(PIN_ZC, INPUT);
  digitalWrite(PIN_OPTO, OPTO_ACTIVE_HIGH ? LOW : HIGH);
#endif
  pinMode(PIN_PIR, INPUT);
  applyLamp(false);
  snprintf(tTelemetry, sizeof(tTelemetry), "%s/%s/telemetry", MQTT_BASE, NODE_ID);
  snprintf(tStatus, sizeof(tStatus), "%s/%s/status", MQTT_BASE, NODE_ID);
  snprintf(tCmd, sizeof(tCmd), "%s/%s/cmd", MQTT_BASE, NODE_ID);
  snprintf(tAck, sizeof(tAck), "%s/%s/ack", MQTT_BASE, NODE_ID);
  snprintf(tConfig, sizeof(tConfig), "%s/%s/config", MQTT_BASE, NODE_ID);
#if MQTT_VERIFY_CA
  tlsClient.setCACert(ROOT_CA);
#else
  tlsClient.setInsecure();
#endif
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setBufferSize(768);
  mqtt.setKeepAlive(30);
  mqtt.setSocketTimeout(5);
  if (!connectWiFi()) return;
  syncTime();
  connectMqtt();
}
void loop() {
  uint32_t now = millis();
  if (WiFi.status()!=WL_CONNECTED) {
    if (now - lastWifiTryMs > 10000) { lastWifiTryMs = now; connectWiFi(); }
    delay(200); return;
  }
  if (!mqtt.connected()) {
    if (now - lastMqttTryMs > 5000) { lastMqttTryMs = now; connectMqtt(); }
  } else mqtt.loop();

  updateFade();

#if SIMULATE_MOTION_MS > 0
  if (now - lastSimMotionMs >= SIMULATE_MOTION_MS) {
    lastSimMotionMs = now; motionNow = true; lastMotionMs = now; everMotion = true;
  } else motionNow = false;
#else
  motionNow = digitalRead(PIN_PIR)==HIGH;
  if (motionNow) { lastMotionMs = now; everMotion = true; }
#endif
  bool want = desiredLamp();
  if (want != lampOn) { lampOn = want; applyLamp(lampOn); dirty = true; }
  if (dirty || (now - lastTelemetryMs >= TELEMETRY_MS)) {
    publishTelemetry(); lastTelemetryMs = now; dirty = false;
  }
  delay(20);
}
