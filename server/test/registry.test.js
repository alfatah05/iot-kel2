import test from 'node:test';
import assert from 'node:assert/strict';
import { createNodeRegistry } from '../src/services/nodeRegistry.js';

function setup() {
  let t = 1000;
  const reg = createNodeRegistry({ offlineAfterS: 45, cmdTimeoutMs: 5000, nowFn: () => t });
  return { reg, tick: (s) => (t += s) };
}

test('node baru terdaftar otomatis saat telemetri pertama', () => {
  const { reg } = setup();
  assert.equal(reg.has('lampu1'), false);
  reg.touch('lampu1', { fw: '0.1.0', mode: 'auto', devs: [{ id: 'lampu', on: true }] });
  assert.equal(reg.has('lampu1'), true);
  assert.equal(reg.snapshot('lampu1').devs[0].on, true);
});

test('id node tidak valid ditolak', () => {
  const { reg } = setup();
  assert.equal(reg.touch('../etc', {}), null);
  assert.equal(reg.touch('a b', {}), null);
  assert.equal(reg.touch('x'.repeat(33), {}), null);
});

test('online berubah menjadi offline setelah lewat batas waktu', () => {
  const { reg, tick } = setup();
  reg.touch('n1', {});
  assert.equal(reg.isOnline('n1'), true);
  tick(46);
  assert.equal(reg.isOnline('n1'), false);
});

test('status offline (Last Will) langsung menandai offline', () => {
  const { reg } = setup();
  reg.touch('n1', {});
  reg.setStatus('n1', 'offline');
  assert.equal(reg.isOnline('n1'), false);
  reg.setStatus('n1', 'online');
  assert.equal(reg.isOnline('n1'), true);
});

test('ack mengubah status perintah, tanpa ack jadi timeout', () => {
  const { reg } = setup();
  reg.touch('n1', {});
  reg.trackCmd('n1', { id: 'c1', dev: 'lampu', action: 'set', on: true });
  assert.equal(reg.snapshot('n1').cmds[0].state, 'pending');
  reg.applyAck('n1', { id: 'c1', ok: true });
  assert.equal(reg.snapshot('n1').cmds[0].state, 'ok');

  reg.trackCmd('n1', { id: 'c2', dev: 'lampu', action: 'set', on: false });
  reg.applyAck('n1', { id: 'c2', ok: false, err: 'relay_fault' });
  assert.equal(reg.snapshot('n1').cmds[1].state, 'failed');
});

test('daftar node terurut dan menghitung yang online', () => {
  const { reg } = setup();
  reg.touch('b', {});
  reg.touch('a', {});
  reg.setStatus('b', 'offline');
  assert.deepEqual(reg.list().map((n) => n.id), ['a', 'b']);
  assert.equal(reg.onlineCount(), 1);
});
