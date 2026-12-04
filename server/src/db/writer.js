import { query, isDbAvailable } from './pool.js';

const lastReadingTs = new Map();
const lastOn = new Map();

function now() {
  return Math.floor(Date.now() / 1000);
}

function hourFloor(ts) {
  return ts - (ts % 3600);
}

async function ensureNode(nodeId, fw) {
  await query(
    `INSERT INTO nodes (id, name, fw_version, last_seen_at)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       last_seen_at = VALUES(last_seen_at),
       fw_version = COALESCE(VALUES(fw_version), fw_version)`,
    [nodeId, nodeId, fw || null, now()],
  );
}

async function ensureDevice(nodeId, devId) {
  await query(
    `INSERT INTO devices (node_id, dev_id, name, type, kind, rated_watt)
     VALUES (?, ?, ?, 'lamp', 'load', 12)
     ON DUPLICATE KEY UPDATE name = name`,
    [nodeId, devId, devId],
  );
}

export async function onStatus(nodeId, status) {
  if (!isDbAvailable()) return;
  await ensureNode(nodeId, null);
  await query(
    `INSERT INTO events (node_id, ts, kind, actor, data) VALUES (?, ?, ?, 'system', ?)`,
    [nodeId, now(), status === 'online' ? 'came_online' : 'went_offline', JSON.stringify({ status })],
  );
}

export async function onTelemetry(nodeId, payload) {
  if (!isDbAvailable()) return;
  const ts = now();
  await ensureNode(nodeId, payload.fw);
  const devs = Array.isArray(payload.devs) ? payload.devs : [];
  for (const d of devs) {
    if (!d?.id) continue;
    await ensureDevice(nodeId, d.id);
    const key = `${nodeId}:${d.id}`;
    const prev = lastOn.get(key);
    const isOn = Boolean(d.on);
    if (prev !== undefined && prev !== isOn) {
      await query(
        `INSERT INTO events (node_id, dev_id, ts, kind, actor, data) VALUES (?, ?, ?, ?, 'device', ?)`,
        [nodeId, d.id, ts, isOn ? 'turned_on' : 'turned_off', JSON.stringify({ mode: payload.mode })],
      );
    }
    lastOn.set(key, isOn);
    const last = lastReadingTs.get(key) || 0;
    if (ts - last < 60) continue;
    lastReadingTs.set(key, ts);
    const watt = typeof d.w === 'number' ? d.w : isOn ? 12 : 0;
    await query(
      `INSERT IGNORE INTO readings (node_id, dev_id, ts, watt, volt, amp, is_on)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nodeId, d.id, ts, watt, d.v ?? null, d.a ?? null, isOn ? 1 : 0],
    );
    const onSec = isOn ? 60 : 0;
    const kwh = (onSec * watt) / 3_600_000;
    const ht = hourFloor(ts);
    await query(
      `INSERT INTO rollups_hourly (node_id, dev_id, hour_ts, kwh, sum_w, samples, max_w, on_seconds)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)
       ON DUPLICATE KEY UPDATE
         kwh = kwh + VALUES(kwh),
         sum_w = sum_w + VALUES(sum_w),
         samples = samples + 1,
         max_w = GREATEST(max_w, VALUES(max_w)),
         on_seconds = on_seconds + VALUES(on_seconds)`,
      [nodeId, d.id, ht, kwh, watt, watt, onSec],
    );
  }
}

export async function onCmdEvent(nodeId, cmd, result) {
  if (!isDbAvailable()) return;
  await query(
    `INSERT INTO events (node_id, dev_id, ts, kind, actor, data) VALUES (?, ?, ?, 'cmd', 'user', ?)`,
    [nodeId, cmd.dev || null, now(), JSON.stringify({ id: cmd.id, action: cmd.action, on: cmd.on, result })],
  );
}
