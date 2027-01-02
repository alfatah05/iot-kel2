/**
 * Persist MQTT events ke MariaDB.
 */
import { query, isDbAvailable } from './pool.js';
import { createOnTimeTracker } from '../services/onTime.js';
import { pushNodeStatus } from '../services/push.js';

const trackOnTime = createOnTimeTracker(Number(process.env.OFFLINE_AFTER_S || 45));

const lastSampleAt = new Map();
const ratedWattCache = new Map();

function now() {
  return Math.floor(Date.now() / 1000);
}

function hourStart(ts) {
  return ts - (ts % 3600);
}

function logErr(ctx, err) {
  console.error('[db-writer]', ctx, err?.message || err);
}

async function ensureNode(nodeId, fw) {
  try {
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
  } catch (e) { logErr(`ensureNode ${nodeId}`, e); }
}

async function ensureDevice(nodeId, deviceId, watt) {
  try {
    await query(
      `INSERT INTO devices (node_id, device_id, name, device_type, load_kind, rated_watt)
       VALUES (?, ?, ?, 'lamp', 'load', ?)
       ON DUPLICATE KEY UPDATE
         rated_watt = COALESCE(VALUES(rated_watt), rated_watt)`,
      [nodeId, deviceId, deviceId, watt ?? 12],
    );
    if (typeof watt === 'number' && watt > 0) {
      ratedWattCache.set(`${nodeId}:${deviceId}`, watt);
      await query(
        `UPDATE devices SET rated_watt = ? WHERE node_id = ? AND device_id = ?`,
        [watt, nodeId, deviceId],
      );
    }
  } catch (e) { logErr(`ensureDevice ${nodeId}/${deviceId}`, e); }
}

export async function onStatus(nodeId, status) {
  if (!isDbAvailable()) return;
  const ts = now();
  try {
    await ensureNode(nodeId, null);
    // status retained dikirim ulang saat server restart: catat hanya kalau berubah
    const event = status === 'online' ? 'came_online' : 'went_offline';
    const prev = await query(
      `SELECT event_kind FROM activity_log
       WHERE node_id = ? AND event_kind IN ('came_online', 'went_offline')
       ORDER BY id DESC LIMIT 1`,
      [nodeId],
    );
    await query(
      `UPDATE nodes SET last_status = ?, last_seen_at = ?, updated_at = ? WHERE id = ?`,
      [status === 'online' ? 'online' : 'offline', ts, ts, nodeId],
    );
    if (prev?.[0]?.event_kind === event) return;
    await query(
      `INSERT INTO activity_log (node_id, occurred_at, event_kind, actor, payload_json)
       VALUES (?, ?, ?, 'system', ?)`,
      [nodeId, ts, event, JSON.stringify({ status })],
    );
    pushNodeStatus(nodeId, event).catch((err) => logErr(`push ${nodeId}`, err));
  } catch (e) { logErr(`onStatus ${nodeId}`, e); }
}

export async function onTelemetry(nodeId, payload) {
  if (!isDbAvailable()) return;
  const ts = now();
  try {
    const devs = Array.isArray(payload.devs) ? payload.devs : [];
    // dihitung sebelum await supaya urutan pesan tidak tertukar
    const used = new Map();
    for (const d of devs) {
      if (!d?.id) continue;
      const key = `${nodeId}:${d.id}`;
      const w = typeof d.w === 'number' ? d.w : typeof d.watt === 'number' ? d.watt : ratedWattCache.get(key) ?? 12;
      used.set(d.id, trackOnTime(key, ts, Boolean(d.on), w));
    }
    await ensureNode(nodeId, payload.fw);

    for (const d of devs) {
      if (!d?.id) continue;
      const deviceId = d.id;
      const reportedW = typeof d.w === 'number' ? d.w : typeof d.watt === 'number' ? d.watt : null;
      await ensureDevice(nodeId, deviceId, reportedW);

      const key = `${nodeId}:${deviceId}`;
      const isOn = Boolean(d.on);

      const watt = reportedW ?? ratedWattCache.get(key) ?? 12;
      const { onSec, kwh, watt: usedW } = used.get(deviceId);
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
        [nodeId, deviceId, hs, kwh, usedW, usedW, onSec],
      );

      // sampel mentah cukup 1x per menit
      if (ts - (lastSampleAt.get(key) || 0) < 60) continue;
      lastSampleAt.set(key, ts);
      await query(
        `INSERT IGNORE INTO telemetry_samples
           (node_id, device_id, sampled_at, watt, volt, amp, is_on)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [nodeId, deviceId, ts, isOn ? watt : 0, d.v ?? null, d.a ?? null, isOn ? 1 : 0],
      );
    }
  } catch (e) { logErr(`onTelemetry ${nodeId}`, e); }
}

export async function onCmdEvent(nodeId, cmd, result) {
  if (!isDbAvailable()) return;
  const ts = now();
  const state =
    result === 'ok' ? 'ok' : result === 'pending' ? 'pending' : result === 'timeout' ? 'timeout' : 'failed';

  try {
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
  } catch (e) { logErr(`onCmdEvent ${nodeId}`, e); }
}

/** Aksi pengguna dari web yang ditampilkan di halaman Aktivitas. */
export async function logUserActivity(nodeId, deviceId, kind, data) {
  if (!isDbAvailable()) return;
  try {
    await ensureNode(nodeId, null);
    await query(
      `INSERT INTO activity_log (node_id, device_id, occurred_at, event_kind, actor, payload_json)
       VALUES (?, ?, ?, ?, 'user', ?)`,
      [nodeId, deviceId, now(), kind, JSON.stringify(data)],
    );
  } catch (e) { logErr(`logUserActivity ${nodeId}`, e); }
}
