/**
 * Konfigurasi Stage 0 — baca env, nilai default aman untuk lokal.
 */
function int(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export const config = {
  port: int('PORT', 3000),
  host: process.env.HOST || '0.0.0.0',
  /** Token tunggal untuk ESP di Stage 0 (nanti diganti token per-node di DB). */
  nodeToken: process.env.NODE_TOKEN || 'dev-node-token-change-me',
  telemetryIntervalS: int('TELEMETRY_INTERVAL_S', 10),
  offlineAfterS: int('OFFLINE_AFTER_S', 45),
};
