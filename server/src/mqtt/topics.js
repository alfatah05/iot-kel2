/**
 * Parsing topik + penanganan pesan masuk dari broker.
 * Sengaja tanpa dependensi eksternal supaya mudah diuji.
 *
 * Skema topik:  <base>/<nodeId>/<kind>
 *   telemetry  ESP → server   (JSON, QoS0/1)
 *   status     ESP → server   ("online"/"offline", retained + Last Will)
 *   ack        ESP → server   (JSON, hasil perintah)
 *   cmd        server → ESP   (JSON, QoS1, tidak retained)
 *   config     server → ESP   (JSON, QoS1, retained)
 */
import { isValidNodeId } from '../services/nodeRegistry.js';

export const KINDS = ['telemetry', 'status', 'ack', 'config'];
const MAX_PAYLOAD = 4096;

export function topicFor(base, nodeId, kind) {
  return `${base}/${nodeId}/${kind}`;
}

export function subscriptionTopics(base) {
  return KINDS.map((k) => `${base}/+/${k}`);
}

export function parseTopic(topic, base) {
  const parts = String(topic).split('/');
  const baseParts = base.split('/');
  if (parts.length !== baseParts.length + 2) return null;
  for (let i = 0; i < baseParts.length; i++) if (parts[i] !== baseParts[i]) return null;
  const nodeId = parts[baseParts.length];
  const kind = parts[baseParts.length + 1];
  if (!isValidNodeId(nodeId) || !KINDS.includes(kind)) return null;
  return { nodeId, kind };
}

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

function sanitizeDev(d) {
  if (!d || typeof d !== 'object' || typeof d.id !== 'string' || !d.id || d.id.length > 64) return null;
  const out = { id: d.id };
  for (const k of ['w', 'v', 'a', 'kwh', 'temp']) {
    const n = num(d[k]);
    if (n !== undefined) out[k] = n;
  }
  for (const k of ['on', 'motion']) {
    if (typeof d[k] === 'boolean') out[k] = d[k];
  }
  return out;
}

export function sanitizeTelemetry(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const out = {};
  if (typeof obj.fw === 'string') out.fw = obj.fw.slice(0, 32);
  if (Number.isInteger(obj.seq)) out.seq = obj.seq;
  if (obj.mode === 'auto' || obj.mode === 'manual') out.mode = obj.mode;
  const rssi = num(obj.rssi);
  if (rssi !== undefined) out.rssi = rssi;
  if (Array.isArray(obj.devs)) {
    out.devs = obj.devs.slice(0, 32).map(sanitizeDev).filter(Boolean);
  }
  return out;
}

function parseJson(payload) {
  try {
    const v = JSON.parse(payload.toString());
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * @returns {string} hasil singkat (untuk log/test): 'telemetry' | 'status' | 'ack' | 'config' | 'ignored:<alasan>'
 */
export function handleMessage({ topic, payload, base, registry, log }) {
  if (payload.length > MAX_PAYLOAD) return 'ignored:too_large';
  const t = parseTopic(topic, base);
  if (!t) return 'ignored:topic';
  const { nodeId, kind } = t;

  if (kind === 'status') {
    const s = payload.toString().trim().toLowerCase();
    if (s !== 'online' && s !== 'offline') return 'ignored:status_value';
    if (!registry.setStatus(nodeId, s)) return 'ignored:registry';
    log?.info({ nodeId, status: s }, 'node status');
    return 'status';
  }

  const obj = parseJson(payload);
  if (!obj) return 'ignored:json';

  if (kind === 'telemetry') {
    const clean = sanitizeTelemetry(obj);
    if (!clean || !registry.touch(nodeId, clean)) return 'ignored:telemetry';
    return 'telemetry';
  }

  if (kind === 'ack') {
    if (typeof obj.id !== 'string' || typeof obj.ok !== 'boolean') return 'ignored:ack';
    registry.applyAck(nodeId, {
      id: obj.id,
      ok: obj.ok,
      err: typeof obj.err === 'string' ? obj.err.slice(0, 120) : undefined,
    });
    log?.info({ nodeId, ack: obj.id, ok: obj.ok }, 'node ack');
    return 'ack';
  }

  if (kind === 'config') {
    registry.setConfig(nodeId, obj);
    return 'config';
  }

  return 'ignored:kind';
}
