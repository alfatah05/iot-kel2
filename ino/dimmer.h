#pragma once
// Dimming phase-control (listrik 50 Hz) untuk BTA16 + MOC3023 + H11AA1.
// H11AA1 memberi pulsa di sekitar zero-cross; timer menembak gate TRIAC setelah jeda tertentu.
// Wajib optocoupler random-phase (MOC3021/3023/3052). MOC3041/3063 TIDAK bisa dimming.
#include <Arduino.h>
#include <math.h>

const uint32_t TICK_US = 50;
const uint32_t HALF_CYCLE_US = 10000;  // 50 Hz
const uint32_t MAX_FIRE_US = 9500;     // batas tembak, dihitung dari tepi naik ZC

enum { DIM_OFF, DIM_PHASE, DIM_FULL };
volatile uint8_t dimMode = DIM_OFF;
volatile uint16_t dimTick = 0, dimFireTick = 0xFFFF;
volatile uint16_t dimDelayUs = 5000;   // jeda dari nol sebenarnya
volatile uint16_t zcOffsetUs = 300;    // setengah lebar pulsa H11AA1, diukur otomatis
volatile uint32_t lastZcUs = 0;

static inline void ARDUINO_ISR_ATTR gate(bool on) {
  digitalWrite(PIN_OPTO, on == OPTO_ACTIVE_HIGH ? HIGH : LOW);
}
// tepi naik = pulsa zero-cross mulai, tepi turun = selesai
void ARDUINO_ISR_ATTR onZeroCross() {
  uint32_t now = micros();
  if (digitalRead(PIN_ZC) == HIGH) {
    if (now - lastZcUs < 7000) return;  // buang noise
    lastZcUs = now;
    if (dimMode == DIM_PHASE) gate(false);
    dimTick = 0;
    uint32_t fire = (uint32_t)zcOffsetUs + dimDelayUs;
    if (fire > MAX_FIRE_US) fire = MAX_FIRE_US;
    dimFireTick = fire / TICK_US;
  } else {
    uint32_t width = now - lastZcUs;
    if (width > 50 && width < 4000) zcOffsetUs = (zcOffsetUs * 7 + width / 2) / 8;
  }
}
// Gate ditahan dari titik tembak sampai zero-cross berikutnya,
// supaya beban kecil (di bawah latching current BTA16) tetap menyala.
void ARDUINO_ISR_ATTR onDimTick() {
  if (dimMode != DIM_PHASE) return;
  if (dimTick < 60000) dimTick++;
  if (dimTick == dimFireTick) gate(true);
  else if (dimTick == (HALF_CYCLE_US + 1000) / TICK_US) gate(false);  // sinyal ZC hilang
}

void dimmerBegin() {
  pinMode(PIN_ZC, INPUT_PULLUP);  // disarankan tambah pull-up 10k ke 3V3
  attachInterrupt(digitalPinToInterrupt(PIN_ZC), onZeroCross, CHANGE);
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  hw_timer_t* t = timerBegin(1000000);
  timerAttachInterrupt(t, &onDimTick);
  timerAlarm(t, TICK_US, true, 0);
#else
  hw_timer_t* t = timerBegin(0, 80, true);
  timerAttachInterrupt(t, &onDimTick, true);
  timerAlarmWrite(t, TICK_US, true);
  timerAlarmEnable(t);
#endif
}

void dimmerSet(uint8_t pct) {
  if (pct == 0)  { dimMode = DIM_OFF;  gate(false); return; }
  if (pct >= 100){ dimMode = DIM_FULL; gate(true);  return; }
  // sudut tembak supaya daya kira-kira sebanding dengan persen
  float delayUs = acosf(2.0f * pct / 100.0f - 1.0f) / PI * HALF_CYCLE_US;
  delayUs = constrain(delayUs, 200.0f, (float)HALF_CYCLE_US - 800.0f);
  dimDelayUs = (uint16_t)delayUs;  // dipakai mulai zero-cross berikutnya
  if (dimMode != DIM_PHASE) { gate(false); dimFireTick = 0xFFFF; dimMode = DIM_PHASE; }
}
