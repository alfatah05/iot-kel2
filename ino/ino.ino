/*
 * iot-kel2 ESP32-C3 — FW 0.7.0
 * Multi-jadwal (tersimpan di flash), bypass, dimming phase-control, fade, PIR
 *
 * Jaringan diurus library src/DewaIoT; file ini hanya logika lampu.
 * Data yang dipakai callback library diakses di dalam dewa.lock()/unlock().
 *
 * SAFE_MODE=1: output hanya Serial. SAFE_MODE=0: hardware aktif.
 * Butuh: root_ca.h, secrets.h, dimmer.h di folder yang sama.
 */
#include "src/DewaIoT/DewaIoT.h"
#include <Preferences.h>
#include <time.h>
#include <string.h>
#include "root_ca.h"
#include "secrets.h"

#define SAFE_MODE 1
#define MQTT_VERIFY_CA 1
#define SIMULATE_MOTION_MS 0
#define MAX_SCHEDULES DEWA_MAX_SCHEDULES

// Pin hardware (sesuaikan dengan board kamu)
const int PIN_OPTO = 4;       // ke optocoupler random-phase (MOC3021/3023/3052) → gate TRIAC
const int PIN_ZC = 6;         // output H11AA1 (zero-cross)
const int PIN_PIR = 5;        // PIR sensor
const bool OPTO_ACTIVE_HIGH = true;

#include "dimmer.h"

const char* NODE_ID = "ESP32C30001";
const char* DEV_ID = "lampu";
const char* FW_VERSION = "0.7.0";
const int MQTT_PORT = 8883;

struct Schedule { uint16_t onMin; uint16_t offMin; bool enabled; bool used; };
// Semua yang disimpan ke flash
struct Saved {
  Schedule schedules[MAX_SCHEDULES];
  uint16_t holdS;
  float ratedWatt;
  uint8_t brightness;
  uint16_t fadeMs;
};

Schedule schedules[MAX_SCHEDULES];
uint8_t scheduleCount = 1;
uint16_t holdS = 60;
float ratedWatt = 12.0f;

uint8_t targetBrightness = 100;
uint8_t currentBrightness = 0;
uint16_t fadeMs = 0;
bool fading = false;
uint32_t fadeStartMs = 0;
uint8_t fadeFrom = 0, fadeTo = 0;

DewaIoT dewa;
Preferences prefs;
bool manualMode = false, manualOn = false, lampOn = false;
bool motionNow = false, everMotion = false;
bool saveNeeded = false;  // config perlu ditulis ke flash
uint32_t lastMotionMs = 0, lastSimMotionMs = 0;
uint32_t totalOnMs = 0, onSinceMs = 0;
bool onTimerActive = false;

void defaultSchedules() {
  schedules[0] = {18 * 60, 6 * 60, true, true};
  scheduleCount = 1;
  for (int i = 1; i < MAX_SCHEDULES; i++) schedules[i].used = false;
}

// ---------- Flash (NVS) ----------
void snapshotSettings(Saved& s) {
  memset(&s, 0, sizeof(s));
  for (int i = 0; i < MAX_SCHEDULES; i++) {
    s.schedules[i].onMin = schedules[i].onMin;
    s.schedules[i].offMin = schedules[i].offMin;
    s.schedules[i].enabled = schedules[i].enabled;
    s.schedules[i].used = schedules[i].used;
  }
  s.holdS = holdS; s.ratedWatt = ratedWatt;
  s.brightness = targetBrightness; s.fadeMs = fadeMs;
}
void loadSettings() {
  Saved s;
  if (prefs.getBytesLength("cfg") != sizeof(s)) return;
  prefs.getBytes("cfg", &s, sizeof(s));
  scheduleCount = 0;
  for (int i = 0; i < MAX_SCHEDULES; i++) {
    schedules[i] = s.schedules[i];
    if (schedules[i].used) scheduleCount++;
  }
  holdS = s.holdS; ratedWatt = s.ratedWatt;
  targetBrightness = s.brightness; fadeMs = s.fadeMs;
  Serial.println("config dimuat dari flash");
}
void saveSettingsIfNeeded() {
  Saved now, old;
  dewa.lock();
  bool need = saveNeeded; saveNeeded = false;
  if (need) snapshotSettings(now);
  dewa.unlock();
  if (!need) return;
  // config retained datang tiap reconnect; tulis hanya kalau beda (hemat flash)
  if (prefs.getBytesLength("cfg") == sizeof(old)) {
    prefs.getBytes("cfg", &old, sizeof(old));
    if (memcmp(&old, &now, sizeof(now)) == 0) return;
  }
  prefs.putBytes("cfg", &now, sizeof(now));
  Serial.println("config disimpan ke flash");
}

// ---------- Logika lampu ----------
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
  if (!timeSynced()) return true;  // belum tahu jam: PIR tetap berfungsi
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

void hwSetBrightness(uint8_t pct) {
#if SAFE_MODE
  if (!fading) Serial.printf("[SAFE] brightness=%u%%\n", pct);
#else
  dimmerSet(pct);
#endif
}

void startFade(uint8_t to) {
  fadeFrom = currentBrightness;
  fadeTo = to;
  fadeStartMs = millis();
  fading = true;
}
// fade halus (ease in-out), hitungannya aman untuk naik maupun turun
void updateFade() {
  if (!fading) return;
  uint32_t elapsed = millis() - fadeStartMs;
  int val = fadeTo;
  if (fadeMs > 0 && elapsed < fadeMs) {
    float t = (float)elapsed / fadeMs;
    t = t * t * (3.0f - 2.0f * t);
    val = fadeFrom + (int)lroundf(((int)fadeTo - (int)fadeFrom) * t);
  } else fading = false;
  if (val != currentBrightness || !fading) {
    currentBrightness = (uint8_t)val;
    hwSetBrightness(currentBrightness);
  }
}

// dipanggil dalam lock
void updateLamp() {
  bool want = desiredLamp();
  if (want == lampOn) return;
  lampOn = want;
  trackOnTime(want);
  startFade(want ? targetBrightness : 0);
  dewa.publishNow();
}

// ---------- Callback dari library (sudah di-lock) ----------
void handleCommand(const DewaCommand& cmd) {
  manualMode = !cmd.autoMode;
  if (manualMode) manualOn = cmd.on;
  updateLamp();
}
void handleConfig(const DewaConfig& cfg) {
  if (cfg.scheduleCount == 0) defaultSchedules();
  if (cfg.scheduleCount > 0) {
    scheduleCount = cfg.scheduleCount;
    for (int i = 0; i < MAX_SCHEDULES; i++) {
      bool used = i < cfg.scheduleCount;
      if (used) schedules[i] = {cfg.schedules[i].onMin, cfg.schedules[i].offMin, cfg.schedules[i].enabled, true};
      else schedules[i].used = false;
    }
  }
  if (cfg.hold >= 5 && cfg.hold <= 3600) holdS = cfg.hold;
  if (cfg.watt > 0 && cfg.watt < 5000) ratedWatt = cfg.watt;
  if (cfg.fadeMs >= 0 && cfg.fadeMs <= 10000) fadeMs = cfg.fadeMs;
  if (cfg.brightness >= 0 && cfg.brightness <= 100) {
    targetBrightness = cfg.brightness;
    if (lampOn) startFade(targetBrightness);
  }
  saveNeeded = true;
}
void fillState(DewaState& s) {
  s.manual = manualMode;
  s.on = lampOn;
  s.motion = motionNow;
  s.watt = ratedWatt;
  s.onSeconds = currentOnMs() / 1000UL;
  s.brightness = currentBrightness;
  s.fadeMs = fadeMs;
}

void setup() {
  // paling awal: pastikan lampu mati
  pinMode(PIN_OPTO, OUTPUT);
  digitalWrite(PIN_OPTO, OPTO_ACTIVE_HIGH ? LOW : HIGH);
  Serial.begin(115200);
  pinMode(PIN_PIR, INPUT);
  setenv("TZ", "WIB-7", 1); tzset();
  defaultSchedules();
  prefs.begin("lampu", false);
  loadSettings();
#if !SAFE_MODE
  dimmerBegin();
#endif
  Serial.printf("\n=== iot-kel2 FW %s SAFE_MODE=%d NODE=%s ===\n", FW_VERSION, SAFE_MODE, NODE_ID);

  dewa.onCommand(handleCommand);
  dewa.onConfig(handleConfig);
  dewa.onState(fillState);
  dewa.begin({WIFI_SSID, WIFI_PASS, MQTT_HOST, MQTT_PORT, MQTT_USER, MQTT_PASS,
             NODE_ID, DEV_ID, CLAIM_PIN, FW_VERSION,
             MQTT_VERIFY_CA ? ROOT_CA : nullptr});
}

void loop() {
  uint32_t now = millis();
  dewa.lock();
  bool motion;
#if SIMULATE_MOTION_MS > 0
  motion = now - lastSimMotionMs >= SIMULATE_MOTION_MS;
  if (motion) lastSimMotionMs = now;
#else
  motion = digitalRead(PIN_PIR) == HIGH;
#endif
  if (motion) { lastMotionMs = now; everMotion = true; }
  if (motion != motionNow) { motionNow = motion; dewa.publishNow(); }
  updateLamp();
  updateFade();
  dewa.unlock();
  saveSettingsIfNeeded();
  delay(10);
}
