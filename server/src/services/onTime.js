/**
 * Hitung waktu nyala dari jarak antar pesan telemetri.
 * Jeda lebih lama dari maxGapS dianggap offline dan tidak dihitung.
 */
export function createOnTimeTracker(maxGapS = 45) {
  const last = new Map(); // key -> { ts, on, watt }
  return function track(key, ts, on, watt) {
    const prev = last.get(key);
    last.set(key, { ts, on, watt });
    const gap = prev ? ts - prev.ts : 0;
    if (!prev?.on || gap <= 0 || gap > maxGapS) return { onSec: 0, kwh: 0, watt: 0 };
    return { onSec: gap, kwh: (gap * prev.watt) / 3_600_000, watt: prev.watt };
  };
}
