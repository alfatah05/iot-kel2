import test from 'node:test';
import assert from 'node:assert/strict';
import { usageRange, fillBuckets, slotRange } from '../src/services/usagePeriod.js';

const TZ = 7 * 3600;
const wib = (s) => Date.parse(s + '+07:00') / 1000;

test('hari ini: data jam 14 WIB masuk bar ke-14, kemarin tidak ikut', () => {
  const r = usageRange('day', wib('2027-01-01T14:30:00'), TZ);
  const bars = fillBuckets(
    [{ hour_start: wib('2026-12-31T23:00:00'), kwh: 5 }, { hour_start: wib('2027-01-01T14:00:00'), kwh: 2 }],
    r,
  );
  assert.equal(bars.length, 24);
  assert.equal(bars[14], 2);
  assert.equal(bars.reduce((a, b) => a + b), 2);
});

test('lewat jam 00 mulai dari nol', () => {
  const r = usageRange('day', wib('2027-01-02T00:05:00'), TZ);
  assert.equal(r.from, wib('2027-01-02T00:00:00'));
});

test('7 dan 30 hari selalu penuh; bulan ini mulai tanggal 1', () => {
  const now = wib('2027-01-01T10:00:00');
  assert.equal(fillBuckets([], usageRange('week', now, TZ)).length, 7);
  assert.equal(fillBuckets([], usageRange('month', now, TZ)).length, 30);
  // 1 Jan 2027 hari Jumat: minggu berjalan mulai Senin 28 Des
  assert.equal(usageRange('week', now, TZ).from, wib('2026-12-28T00:00:00'));
  assert.equal(usageRange('thismonth', now, TZ).from, wib('2027-01-01T00:00:00'));
});

test('klik bar: label dan rentang sesuai hari / jam', () => {
  const now = wib('2027-01-01T14:30:00');
  const week = slotRange(usageRange('week', now, TZ), '0', now, TZ);
  assert.equal(week.label, 'Sen, 28 Des');
  assert.equal(week.hours, 24);
  assert.equal(slotRange(usageRange('day', now, TZ), '9', now, TZ).label, '09.00–10.00');
  assert.equal(slotRange(usageRange('day', now, TZ), '20', now, TZ), null);
  assert.equal(slotRange(usageRange('day', now, TZ), undefined, now, TZ), null);
});
