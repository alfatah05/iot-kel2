/** Pembagian waktu untuk /api/usage, memakai hari kalender lokal (default WIB). */
const DAY = 86400;

export function usageRange(period, now, tz) {
  const localDay = Math.floor((now + tz) / DAY);
  const startOfDay = (d) => d * DAY - tz;
  const local = (d) => new Date(d * DAY * 1000);

  if (period === 'day') {
    return { from: startOfDay(localDay), step: 3600, count: 24, axis: ['00', '06', '12', '18', '24'] };
  }
  if (period === 'thismonth') {
    const t = local(localDay);
    const first = localDay - (t.getUTCDate() - 1);
    return { from: startOfDay(first), step: DAY, count: t.getUTCDate(), axis: [] };
  }
  if (period === 'week') {
    // minggu berjalan, Senin s.d. Minggu (hari yang belum datang tetap digambar)
    const monday = localDay - ((local(localDay).getUTCDay() + 6) % 7);
    return { from: startOfDay(monday), step: DAY, count: 7, axis: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] };
  }
  const count = 30;
  const first = localDay - (count - 1);
  const axis = [0, 7, 14, 21, 29].map((i) => String(local(first + i).getUTCDate()));
  return { from: startOfDay(first), step: DAY, count, axis };
}

/** rows: [{ hour_start, kwh }] -> array kWh sepanjang range.count (slot kosong = 0). */
export function fillBuckets(rows, { from, step, count }) {
  const out = Array(count).fill(0);
  for (const r of rows) {
    const i = Math.floor((Number(r.hour_start) - from) / step);
    if (i >= 0 && i < count) out[i] += Number(r.kwh || 0);
  }
  return out;
}

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** Rentang satu bar yang diklik; null kalau indeksnya tidak valid / di masa depan. */
export function slotRange(range, raw, now, tz) {
  const index = raw === undefined || raw === '' ? NaN : Number(raw);
  if (!Number.isInteger(index) || index < 0 || index >= range.count) return null;
  const from = range.from + index * range.step;
  if (from > now) return null;
  const to = from + range.step;
  const t = new Date((from + tz) * 1000);
  const jam = (d) => `${String(d.getUTCHours()).padStart(2, '0')}.00`;
  const label =
    range.step === 3600
      ? `${jam(t)}–${jam(new Date((to + tz) * 1000))}`
      : `${HARI[t.getUTCDay()]}, ${t.getUTCDate()} ${BULAN[t.getUTCMonth()]}`;
  const hours = Math.max(1, Math.ceil((Math.min(now, to) - from) / 3600));
  return { index, from, to, label, hours };
}
