import { isValidNodeId } from '../services/nodeRegistry.js';
import * as dbWriter from '../db/writer.js';

export const KINDS = ['telemetry', 'status', 'ack', 'config', 'claim'];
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
  for (const k of ['w', 'v', 'a', 'kwh', 'temp', 'bri', 'fade']) {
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
    dbWriter.onStatus(nodeId, s).catch(() => {});
    return 'status';
  }

  const obj = parseJson(payload);
  if (!obj) return 'ignored:json';

  if (kind === 'telemetry') {
    const clean = sanitizeTelemetry(obj);
    if (!clean || !registry.touch(nodeId, clean)) return 'ignored:telemetry';
    dbWriter.onTelemetry(nodeId, clean).catch(() => {});
    return 'telemetry';
  }

  if (kind === 'ack') {
    if (typeof obj.id !== 'string' || typeof obj.ok !== 'boolean') return 'ignored:ack';
    const sent = registry.applyAck(nodeId, {
      id: obj.id,
      ok: obj.ok,
      err: typeof obj.err === 'string' ? obj.err.slice(0, 120) : undefined,
    });
    log?.info({ nodeId, ack: obj.id, ok: obj.ok }, 'node ack');
    dbWriter.onCmdEvent(nodeId, { id: obj.id, dev: obj.dev ?? sent?.dev, action: sent?.action, on: sent?.on }, obj.ok ? 'ok' : 'failed').catch(() => {});
    return 'ack';
  }

  if (kind === 'claim') {
    if (typeof obj.h !== 'string' || !/^[0-9a-f]{64}$/.test(obj.h)) return 'ignored:claim';
    registry.setClaimHash(nodeId, obj.h);
    return 'claim';
  }

  if (kind === 'config') {
    registry.setConfig(nodeId, obj);
    return 'config';
  }

  return 'ignored:kind';
}
