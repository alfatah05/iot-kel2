#include "DewaJson.h"
#include <string.h>
#include <stdlib.h>
#include <ctype.h>

namespace {
// posisi nilai setelah "key":  (nullptr kalau key tidak ada)
const char* findValue(const char* from, const char* key) {
  char pat[24]; snprintf(pat, sizeof(pat), "\"%s\"", key);
  const char* p = strstr(from, pat); if (!p) return nullptr;
  p = strchr(p + strlen(pat), ':'); if (!p) return nullptr;
  p++;
  while (*p == ' ' || *p == '\t' || *p == '\n' || *p == '\r') p++;
  return p;
}
void getStr(const char* json, const char* key, char* out, size_t len) {
  out[0] = 0;
  const char* p = findValue(json, key);
  if (!p || *p != '"') return;
  p++;
  size_t i = 0;
  while (*p && *p != '"' && i + 1 < len) out[i++] = *p++;
  out[i] = 0;
}
float getNum(const char* json, const char* key, float def) {
  const char* p = findValue(json, key);
  if (!p) return def;
  if (*p == '"') p++;
  return atof(p);
}
bool parseHHMM(const char* s, uint16_t& out) {
  if (strlen(s) < 5 || s[2] != ':') return false;
  if (!isdigit((unsigned char)s[0]) || !isdigit((unsigned char)s[1]) ||
      !isdigit((unsigned char)s[3]) || !isdigit((unsigned char)s[4])) return false;
  int h = (s[0]-'0')*10 + (s[1]-'0'), m = (s[3]-'0')*10 + (s[4]-'0');
  if (h > 23 || m > 59) return false;
  out = h * 60 + m;
  return true;
}
// ambil satu pasang "on"/"off" dari satu blok jadwal
bool parseWindow(const char* block, DewaSchedule& s) {
  char on[8], off[8];
  getStr(block, "on", on, sizeof(on));
  getStr(block, "off", off, sizeof(off));
  if (!parseHHMM(on, s.onMin) || !parseHHMM(off, s.offMin)) return false;
  const char* en = findValue(block, "enabled");
  if (!en) en = findValue(block, "en");
  s.enabled = !(en && (strncmp(en, "false", 5) == 0 || *en == '0'));
  return true;
}
}  // namespace

bool dewaParseCommand(const char* json, const char* defaultDev, DewaCommand& c) {
  char action[16];
  getStr(json, "id", c.id, sizeof(c.id));
  getStr(json, "dev", c.dev, sizeof(c.dev));
  if (!c.dev[0]) strlcpy(c.dev, defaultDev, sizeof(c.dev));
  getStr(json, "action", action, sizeof(action));
  c.autoMode = strcmp(action, "auto") == 0;
  c.on = false;
  if (c.autoMode) return true;
  const char* on = findValue(json, "on");
  if (strcmp(action, "set") != 0 || !on) return false;
  c.on = strncmp(on, "true", 4) == 0;
  return c.on || strncmp(on, "false", 5) == 0;
}

void dewaParseConfig(const char* json, DewaConfig& cfg) {
  cfg.hold = (int)getNum(json, "hold", -1);
  cfg.watt = getNum(json, "watt", -1);
  cfg.brightness = (int)getNum(json, "brightness", -1);
  cfg.fadeMs = (int)getNum(json, "fadeMs", -1);

  const char* list = findValue(json, "schedules");
  if (!list) {  // format lama: {"sched":{"on":..,"off":..}}
    if (parseWindow(json, cfg.schedules[0])) { cfg.schedules[0].enabled = true; cfg.scheduleCount = 1; }
    return;
  }
  cfg.scheduleCount = 0;
  const char* end = strchr(list, ']');
  const char* open = strchr(list, '{');
  while (open && end && open < end && cfg.scheduleCount < DEWA_MAX_SCHEDULES) {
    const char* close = strchr(open, '}');
    if (!close) break;
    char block[128];
    size_t n = close - open + 1;
    if (n < sizeof(block)) {  // tiap jadwal dibaca sendiri, urutan key bebas
      memcpy(block, open, n); block[n] = 0;
      if (parseWindow(block, cfg.schedules[cfg.scheduleCount])) cfg.scheduleCount++;
    }
    open = strchr(close, '{');
  }
}
