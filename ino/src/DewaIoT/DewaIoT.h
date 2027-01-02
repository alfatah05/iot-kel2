#pragma once
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include "DewaJson.h"

struct DewaSettings {
  const char* wifiSsid;
  const char* wifiPass;
  const char* host;
  uint16_t port;
  const char* user;
  const char* pass;
  const char* nodeId;
  const char* devId;
  const char* claimPin;
  const char* fwVersion;
  const char* caCert;  // nullptr = TLS tanpa verifikasi (hanya untuk tes)
};

// kondisi perangkat, diisi sketch saat library mau kirim data
struct DewaState {
  bool manual, on, motion;
  float watt;
  uint32_t onSeconds;
  uint8_t brightness;
  uint16_t fadeMs;
};

// Semua callback dipanggil dalam keadaan sudah di-lock.
typedef void (*DewaCommandHandler)(const DewaCommand&);
typedef void (*DewaConfigHandler)(const DewaConfig&);
typedef void (*DewaStateProvider)(DewaState&);

class DewaIoT {
 public:
  DewaIoT();
  void onCommand(DewaCommandHandler h) { _onCommand = h; }
  void onConfig(DewaConfigHandler h)   { _onConfig = h; }
  void onState(DewaStateProvider h)    { _onState = h; }

  void begin(const DewaSettings& settings);  // tidak menunggu koneksi
  void publishNow() { _dirty = true; }      // kirim telemetry secepatnya
  bool connected() const { return _connected; }

  // pakai saat sketch mengubah data yang juga dipakai callback
  void lock();
  void unlock();

 private:
  static void taskEntry(void* self);
  void run();
  bool connectBroker();
  void handleMessage(const char* topic, const uint8_t* payload, unsigned int length);
  void readState(DewaState& s);
  void publishTelemetry();
  void publishAck(const char* id, const char* error);
  void publishClaim();

  DewaSettings _cfg;
  WiFiClientSecure _tls;
  PubSubClient _mqtt;  // hanya disentuh task jaringan
  SemaphoreHandle_t _mutex = nullptr;
  DewaCommandHandler _onCommand = nullptr;
  DewaConfigHandler _onConfig = nullptr;
  DewaStateProvider _onState = nullptr;
  volatile bool _dirty = true;
  volatile bool _connected = false;
  uint32_t _seq = 0;
  char _tTelemetry[64], _tStatus[64], _tCmd[64], _tAck[64], _tConfig[64], _tClaim[64];
};
