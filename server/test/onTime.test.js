import test from 'node:test';
import assert from 'node:assert/strict';
import { createOnTimeTracker } from '../src/services/onTime.js';

test('menjumlah detik nyala sebenarnya, termasuk nyala singkat', () => {
  const t = createOnTimeTracker(45);
  const msgs = [[0, false], [10, true], [25, true], [30, false], [45, false]];
  const total = msgs.reduce((s, [ts, on]) => s + t('a', ts, on, 12).onSec, 0);
  assert.equal(total, 20);
});

test('jeda offline tidak dihitung', () => {
  const t = createOnTimeTracker(45);
  t('a', 0, true, 12);
  assert.equal(t('a', 3600, true, 12).onSec, 0);
});
