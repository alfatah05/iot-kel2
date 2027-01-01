/** Info harian & peringatan pemakaian (fungsi murni, mudah dites). */
const angka = (n) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 });

export function compare(now, before) {
  if (!(before > 0)) return null;
  const pct = Math.round(((now - before) / before) * 100);
  return { pct, arah: Math.abs(pct) < 5 ? 'sama' : pct > 0 ? 'lebih tinggi' : 'lebih rendah' };
}

const kalimat = (c, pembanding) =>
  c.arah === 'sama' ? `Hampir sama dengan ${pembanding}` : `${Math.abs(c.pct)}% ${c.arah} dari ${pembanding}`;

/** u: { todaySoFar, yesterdaySameTime, yesterday, dayBefore, month, target } dalam kWh */
export function buildInsights(u, { dayStart, now }) {
  const daily = [];
  const alerts = [];

  const hariIni = compare(u.todaySoFar, u.yesterdaySameTime);
  if (hariIni) {
    daily.push({
      id: `today-${dayStart}`,
      kind: 'usage',
      ts: dayStart,
      title: `Pemakaian hari ini ${hariIni.arah === 'sama' ? 'stabil' : hariIni.arah}`,
      sub: `${kalimat(hariIni, 'kemarin di jam yang sama')} (${angka(u.todaySoFar * 1000)} Wh)`,
    });
    if (hariIni.pct >= 20) {
      alerts.push({ id: 'usage-up', level: 'warn', title: 'Pemakaian hari ini naik', sub: kalimat(hariIni, 'kemarin'), to: '/usage' });
    }
  }

  if (u.yesterday > 0) {
    const c = compare(u.yesterday, u.dayBefore);
    daily.push({
      id: `recap-${dayStart}`,
      kind: 'usage',
      ts: dayStart,
      title: `Rekap kemarin: ${angka(u.yesterday * 1000)} Wh`,
      sub: c ? kalimat(c, 'hari sebelumnya') : 'Belum ada pembanding hari sebelumnya',
    });
  }

  const pakai = u.target > 0 ? Math.round((u.month / u.target) * 100) : 0;
  if (pakai >= 80) {
    const item = {
      id: `target-${pakai >= 100 ? 'over' : 'near'}`,
      title: pakai >= 100 ? 'Target bulanan terlampaui' : 'Mendekati target bulanan',
      sub: `${pakai}% dari ${angka(u.target)} kWh`,
    };
    alerts.push({ ...item, level: pakai >= 100 ? 'error' : 'warn', to: '/usage' });
    daily.push({ ...item, kind: 'usage', ts: dayStart });
  }

  return { daily, alerts, ts: now };
}
