#pragma once
#include <Arduino.h>

const int DEWA_MAX_SCHEDULES = 6;

struct DewaSchedule { uint16_t onMin; uint16_t offMin; bool enabled; };
struct DewaCommand  { char id[40]; char dev[40]; bool autoMode; bool on; };
// Nilai -1 = tidak dikirim server, jangan diubah
struct DewaConfig {
  int hold = -1;
  float watt = -1;
  int brightness = -1;
  int fadeMs = -1;
  int scheduleCount = -1;  // 0 = ada "schedules" tapi tidak ada yang valid
  DewaSchedule schedules[DEWA_MAX_SCHEDULES];
};

// false kalau perintahnya tidak dikenal
bool dewaParseCommand(const char* json, const char* defaultDev, DewaCommand& out);
void dewaParseConfig(const char* json, DewaConfig& out);
