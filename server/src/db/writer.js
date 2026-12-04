/**
 * Persist MQTT events ke MariaDB.
 * Gagal tulis DB tidak memutus jalur MQTT.
 */
import { query, isDbAvailable } from './pool.js';

const lastSampleAt = new Map();
const lastOn = new Map();

function now() {
  return Math.floor(Date.now() / 1000);
}

function hourStart(ts) {
  return ts - (ts % 3600);
}

async function ensureNode(nodeId, fw) {
  await query(
    `INSERT INTO nodes (id, name, fw_version, last_seen_at, last_status, updated_at)
     VALUES (?, ?, ?, ?, 'online', ?)
     ON DUPLICATE KEY UPDATE
       last_seen_at = VALUES(last_seen_at),
       last_status = 'online',
       fw_version = COALESCE(VALUES(fw_version), fw_version),
       updated_at = VALUES(updated_at)`,
    [nodeId, nodeId, fw || null, now(), now()],
  );
}

async function ensureDevice(nodeId, deviceId) {
  await query(
    `INSERT INTO devices (node_id, device_id, name, device_type, load_kind, rated_watt)
     VALUES (?, ?, ?, 'lamp', 'load', 12)
     ON DUPLICATE KEY UPDATE name = name`,
    [nodeId, deviceId, deviceId],
  );
}

export async function onStatus(nodeId, status) {
  if (!isDbAvailable()) return;
  const ts = now();
  await ensureNode(nodeId, null);
  await query(
    `UPDATE nodes SET last_status = ?, last_seen_at = ?, updated_at = ? WHERE id = ?`,
    [status === 'online' ? 'online' : 'offline', ts, ts, nodeId],
  );
  await query(
    `INSERT INTO activity_log (node_id, occurred_at, event_kind, actor, payload_json)
     VALUES (?, ?, ?, 'system', ?)`,
    [nodeId, ts, status === 'online' ? 'came_online' : 'went_offline', JSON.stringify({ status })],
  );
}

export async function onTelemetry(nodeId, payload) {
  if (!isDbAvailable()) return;
  const ts = now();
  await ensureNode(nodeId, payload.fw);
  const devs = Array.isArray(payload.devs) ? payload.devs : [];

  for (const d of devs) {
    if (!d?.id) continue;
    const deviceId = d.id;
    await ensureDevice(nodeId, deviceId);

    const key = `${nodeId}:${deviceId}`;
    const isOn = Boolean(d.on);
    const prev = lastOn.get(key);

    if (prev !== undefined && prev !== isOn) {
      await query(
        `INSERT INTO activity_log (node_id, device_id, occurred_at, event_kind, actor, payload_json)
         VALUES (?, ?, ?, ?, 'device', ?)`,
        [nodeId, deviceId, ts, isOn ? 'turned_on' : 'turned_off', JSON.stringify({ mode: payload.mode })],
      );
    }
    lastOn.set(key, isOn);

    const last = lastSampleAt.get(key) || 0;
    if (ts - last < 60) continue;
    lastSampleAt.set(key, ts);

    const watt = typeof d.w === 'number' ? d.w : isOn ? 12 : 0;
    await query(
      `INSERT IGNORE INTO telemetry_samples
         (node_id, device_id, sampled_at, watt, volt, amp, is_on)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nodeId, deviceId, ts, watt, d.v ?? null, d.a ?? null, isOn ? 1 : 0],
    );

    const onSec = isOn ? 60 : 0;
    const kwh = (onSec * watt) / 3_600_000;
    const hs = hourStart(ts);
    await query(
      `INSERT INTO telemetry_hourly
         (node_id, device_id, hour_start, kwh, sum_watt, sample_count, max_watt, on_seconds)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)
       ON DUPLICATE KEY UPDATE
         kwh = kwh + VALUES(kwh),
         sum_watt = sum_watt + VALUES(sum_watt),
         sample_count = sample_count + 1,
         max_watt = GREATEST(max_watt, VALUES(max_watt)),
         on_seconds = on_seconds + VALUES(on_seconds)`,
      [nodeId, deviceId, hs, kwh, watt, watt, onSec],
    );
  }
}

export async function onCmdEvent(nodeId, cmd, result) {
  if (!isDbAvailable()) return;
  const ts = now();
  const state =
    result === 'ok' ? 'ok' : result === 'pending' ? 'pending' : result === 'timeout' ? 'timeout' : 'failed';

  if (cmd.id) {
    await query(
      `INSERT INTO command_log (node_id, device_id, cmd_id, action, desired_on, state, requested_at, finished_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE state = VALUES(state), finished_at = VALUES(finished_at)`,
      [
        nodeId,
        cmd.dev || null,
        cmd.id,
        cmd.action || 'set',
        typeof cmd.on === 'boolean' ? (cmd.on ? 1 : 0) : null,
        state,
        ts,
        state === 'pending' ? null : ts,
      ],
    );
  }

  await query(
    `INSERT INTO activity_log (node_id, device_id, occurred_at, event_kind, actor, payload_json)
     VALUES (?, ?, ?, 'cmd', 'user', ?)`,
    [nodeId, cmd.dev || null, ts, JSON.stringify({ id: cmd.id, action: cmd.action, on: cmd.on, result: state })],
  );
}
