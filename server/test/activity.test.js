import test from 'node:test';
import assert from 'node:assert/strict';
import { configChanges, manualEvent } from '../src/services/activity.js';

test('perubahan jadwal dijelaskan', () => {
  const a = { schedules: [{ id: 's1', on: '18:00', off: '06:00', enabled: true }], watt: 12 };
  const b = { schedules: [{ id: 's1', on: '19:00', off: '06:00', enabled: false }], watt: 12 };
  assert.deepEqual(configChanges(a, b), ['Jadwal 1 diubah ke 19:00–06:00', 'Jadwal 1 dimatikan']);
});

test('nyala/mati manual vs saklar bypass', () => {
  assert.equal(manualEvent({ action: 'set', on: true }, { on: false }, 'auto').type, 'on');
  assert.equal(manualEvent({ action: 'set', on: false }, { on: false }, 'auto').type, 'bypass');
  assert.equal(manualEvent({ action: 'set', on: true }, { on: true }, 'manual'), null);
});
