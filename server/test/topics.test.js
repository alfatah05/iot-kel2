import test from 'node:test';
import assert from 'node:assert/strict';
import { createNodeRegistry } from '../src/services/nodeRegistry.js';
import { handleMessage, parseTopic, subscriptionTopics, topicFor } from '../src/mqtt/topics.js';

const base = 'iot';
const buf = (s) => Buffer.from(typeof s === 'string' ? s : JSON.stringify(s));
const mk = () => createNodeRegistry();

test('parseTopic', () => {
  assert.deepEqual(parseTopic('iot/lampu1/telemetry', base), { nodeId: 'lampu1', kind: 'telemetry' });
  assert.equal(parseTopic('iot/lampu1/cmd', base), null); // cmd bukan topik masuk
  assert.equal(parseTopic('iot/lampu1', base), null);
  assert.equal(parseTopic('lain/lampu1/telemetry', base), null);
  assert.equal(parseTopic('iot/a b/telemetry', base), null);
  assert.deepEqual(parseTopic('rumah/iot/n1/ack', 'rumah/iot'), { nodeId: 'n1', kind: 'ack' });
});

test('topicFor & subscriptionTopics', () => {
  assert.equal(topicFor(base, 'n1', 'cmd'), 'iot/n1/cmd');
  assert.deepEqual(subscriptionTopics(base), ['iot/+/telemetry', 'iot/+/status', 'iot/+/ack', 'iot/+/config', 'iot/+/claim']);
});

test('telemetri valid dicatat dan disanitasi', () => {
  const registry = mk();
  const r = handleMessage({
    topic: 'iot/lampu1/telemetry',
    payload: buf({ fw: '0.1.0', seq: 5, mode: 'auto', rssi: -61, devs: [{ id: 'lampu', on: true, motion: false, evil: 'x' }, { nope: 1 }] }),
    base,
    registry,
  });
  assert.equal(r, 'telemetry');
  const s = registry.snapshot('lampu1');
  assert.equal(s.mode, 'auto');
  assert.equal(s.rssi, -61);
  assert.deepEqual(s.devs, [{ id: 'lampu', on: true, motion: false }]);
});

test('status online/offline', () => {
  const registry = mk();
  assert.equal(handleMessage({ topic: 'iot/n1/status', payload: buf('online'), base, registry }), 'status');
  assert.equal(registry.isOnline('n1'), true);
  handleMessage({ topic: 'iot/n1/status', payload: buf('offline'), base, registry });
  assert.equal(registry.isOnline('n1'), false);
  assert.equal(handleMessage({ topic: 'iot/n1/status', payload: buf('halo'), base, registry }), 'ignored:status_value');
});

test('ack memperbarui perintah yang dilacak', () => {
  const registry = mk();
  registry.touch('n1', {});
  registry.trackCmd('n1', { id: 'c9', dev: 'lampu', action: 'set', on: true });
  assert.equal(handleMessage({ topic: 'iot/n1/ack', payload: buf({ id: 'c9', ok: true }), base, registry }), 'ack');
  assert.equal(registry.snapshot('n1').cmds[0].state, 'ok');
});

test('config retained dimuat ke registry', () => {
  const registry = mk();
  handleMessage({ topic: 'iot/n1/config', payload: buf({ v: 1, sched: { on: '18:00', off: '06:00' }, hold: 60 }), base, registry });
  assert.equal(registry.getConfig('n1').hold, 60);
});

test('pesan rusak atau terlalu besar diabaikan tanpa error', () => {
  const registry = mk();
  assert.equal(handleMessage({ topic: 'iot/n1/telemetry', payload: buf('{bukan json'), base, registry }), 'ignored:json');
  assert.equal(handleMessage({ topic: 'iot/n1/telemetry', payload: buf('[1,2]'), base, registry }), 'ignored:json');
  assert.equal(handleMessage({ topic: 'iot/n1/telemetry', payload: Buffer.alloc(5000, 'a'), base, registry }), 'ignored:too_large');
  assert.equal(handleMessage({ topic: 'iot/n1/ack', payload: buf({ id: 1 }), base, registry }), 'ignored:ack');
  assert.equal(registry.has('n1'), false);
});
