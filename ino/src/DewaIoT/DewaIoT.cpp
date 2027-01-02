#include "DewaIoT.h"
#include <mbedtls/sha256.h>
#include <time.h>
#include <string.h>

namespace {
const char* BASE = "iot";
const uint32_t TELEMETRY_MS = 15000;
const uint32_t WIFI_RETRY_MS = 15000;
const uint32_t MQTT_RETRY_MS = 5000;
const long TZ_OFFSET_S = 7 * 3600;
const char* boolStr(bool b) { return b ? "true" : "false"; }
}

DewaIoT::DewaIoT() : _mqtt(_tls) {}

void DewaIoT::lock()   { xSemaphoreTakeRecursive(_mutex, portMAX_DELAY); }
void DewaIoT::unlock() { xSemaphoreGiveRecursive(_mutex); }

void DewaIoT::begin(const DewaSettings& settings) {
  _cfg = settings;
  _mutex = xSemaphoreCreateRecursiveMutex();
  struct { char* buf; const char* name; } topics[] = {
    {_tTelemetry, "telemetry"}, {_tStatus, "status"}, {_tCmd, "cmd"},
    {_tAck, "ack"}, {_tConfig, "config"}, {_tClaim, "claim"}};
  for (auto& t : topics) snprintf(t.buf, 64, "%s/%s/%s", BASE, _cfg.nodeId, t.name);

  if (_cfg.caCert) _tls.setCACert(_cfg.caCert);
  else _tls.setInsecure();
  _mqtt.setServer(_cfg.host, _cfg.port);
  _mqtt.setCallback([this](char* topic, uint8_t* payload, unsigned int len) {
    handleMessage(topic, payload, len);
  });
  _mqtt.setBufferSize(1200);
  _mqtt.setKeepAlive(30);
  _mqtt.setSocketTimeout(5);
  xTaskCreate(taskEntry, "dewaiot", 12288, this, 1, nullptr);
}

void DewaIoT::taskEntry(void* self) { static_cast<DewaIoT*>(self)->run(); }

void DewaIoT::run() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(_cfg.wifiSsid, _cfg.wifiPass);
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
  uint32_t lastWifiTry = millis(), lastMqttTry = 0, lastTelemetry = 0;
  bool wifiWasUp = false;

  for (;;) {
    vTaskDelay(pdMS_TO_TICKS(20));
    uint32_t now = millis();

    if (WiFi.status() != WL_CONNECTED) {
      wifiWasUp = false;
      _connected = false;
      if (now - lastWifiTry >= WIFI_RETRY_MS) {
        lastWifiTry = now;
        Serial.println("WiFi: coba lagi");
        WiFi.disconnect();
        WiFi.begin(_cfg.wifiSsid, _cfg.wifiPass);
      }
      continue;
    }
    if (!wifiWasUp) {  // baru tersambung
      wifiWasUp = true;
      Serial.println("WiFi OK");
      configTime(TZ_OFFSET_S, 0, "time.google.com", "pool.ntp.org", "time.cloudflare.com");
    }
    if (!_mqtt.connected()) {
      _connected = false;
      if (_cfg.caCert && time(nullptr) < 1700000000) continue;  // TLS butuh jam benar
      if (lastMqttTry && now - lastMqttTry < MQTT_RETRY_MS) continue;
      lastMqttTry = now;
      if (!connectBroker()) continue;
    }
    _mqtt.loop();
    if (_dirty || now - lastTelemetry >= TELEMETRY_MS) {
      publishTelemetry();
      lastTelemetry = now;
    }
  }
}

bool DewaIoT::connectBroker() {
  if (!_mqtt.connect(_cfg.nodeId, _cfg.user, _cfg.pass, _tStatus, 1, true, "offline")) {
    Serial.printf("MQTT FAIL %d\n", _mqtt.state());
    return false;
  }
  Serial.println("MQTT OK");
  _mqtt.subscribe(_tCmd, 1);
  _mqtt.subscribe(_tConfig, 1);
  _mqtt.publish(_tStatus, "online", true);
  publishClaim();
  _connected = true;
  _dirty = true;  // sync state terbaru
  return true;
}

void DewaIoT::handleMessage(const char* topic, const uint8_t* payload, unsigned int length) {
  static char buf[1024];
  if (length >= sizeof(buf)) return;
  memcpy(buf, payload, length);
  buf[length] = 0;
  Serial.printf("<< %s %s\n", topic, buf);

  if (strcmp(topic, _tCmd) == 0) {
    DewaCommand cmd;
    bool valid = dewaParseCommand(buf, _cfg.devId, cmd);
    if (strcmp(cmd.dev, _cfg.devId) != 0) { publishAck(cmd.id, "unknown_dev"); return; }
    if (!valid) { publishAck(cmd.id, "bad_cmd"); return; }
    lock();
    if (_onCommand) _onCommand(cmd);
    unlock();
    _dirty = true;
    publishAck(cmd.id, nullptr);
  } else if (strcmp(topic, _tConfig) == 0) {
    DewaConfig cfg;
    dewaParseConfig(buf, cfg);
    lock();
    if (_onConfig) _onConfig(cfg);
    unlock();
    _dirty = true;
  }
}

void DewaIoT::readState(DewaState& s) {
  s = DewaState();
  lock();
  if (_onState) _onState(s);
  unlock();
}

void DewaIoT::publishTelemetry() {
  _dirty = false;
  DewaState s;
  readState(s);
  char buf[420];
  snprintf(buf, sizeof(buf),
    "{\"fw\":\"%s\",\"seq\":%lu,\"mode\":\"%s\",\"rssi\":%d,"
    "\"devs\":[{\"id\":\"%s\",\"on\":%s,\"motion\":%s,\"w\":%.1f,\"on_s\":%lu,"
    "\"bri\":%u,\"fade\":%u}]}",
    _cfg.fwVersion, (unsigned long)(++_seq), s.manual ? "manual" : "auto", (int)WiFi.RSSI(),
    _cfg.devId, boolStr(s.on), boolStr(s.motion), s.watt, (unsigned long)s.onSeconds,
    s.brightness, s.fadeMs);
  _mqtt.publish(_tTelemetry, buf, false);
}

void DewaIoT::publishAck(const char* id, const char* error) {
  if (!id[0]) return;
  DewaState s;
  readState(s);
  char buf[192];
  int n = snprintf(buf, sizeof(buf), "{\"id\":\"%s\",\"dev\":\"%s\",\"ok\":%s,\"on\":%s",
                   id, _cfg.devId, boolStr(!error), boolStr(s.on));
  if (error) snprintf(buf + n, sizeof(buf) - n, ",\"err\":\"%s\"}", error);
  else snprintf(buf + n, sizeof(buf) - n, "}");
  _mqtt.publish(_tAck, buf, false);
}

// hanya hash PIN yang dikirim
void DewaIoT::publishClaim() {
  String src = String(_cfg.nodeId) + ":" + _cfg.claimPin;
  unsigned char hash[32];
  mbedtls_sha256((const unsigned char*)src.c_str(), src.length(), hash, 0);
  char msg[80] = "{\"h\":\"";
  for (int i = 0; i < 32; i++) sprintf(msg + 6 + i * 2, "%02x", hash[i]);
  strcat(msg, "\"}");
  _mqtt.publish(_tClaim, msg, true);
}
