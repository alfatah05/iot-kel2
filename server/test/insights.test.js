import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInsights } from '../src/services/insights.js';

const ctx = { dayStart: 0, now: 3600 };
const base = { todaySoFar: 0, yesterdaySameTime: 0, yesterday: 0, dayBefore: 0, month: 0, target: 300 };

test('tanpa data tidak ada notif maupun alert', () => {
  const r = buildInsights(base, ctx);
  assert.equal(r.daily.length + r.alerts.length, 0);
});

test('lebih rendah dari kemarin: notif saja, tanpa alert', () => {
  const r = buildInsights({ ...base, todaySoFar: 0.5, yesterdaySameTime: 1 }, ctx);
  assert.match(r.daily[0].sub, /50% lebih rendah/);
  assert.equal(r.alerts.length, 0);
});

test('naik banyak dan lewat target memunculkan dua alert', () => {
  const r = buildInsights({ ...base, todaySoFar: 2, yesterdaySameTime: 1, month: 310 }, ctx);
  assert.deepEqual(r.alerts.map((a) => a.id), ['usage-up', 'target-over']);
});
