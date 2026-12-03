/**
 * Konfigurasi Stage 0 — polling HTTP.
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
  /** Token tunggal untuk ESP (Stage 0). Nanti per-node di DB. */
  nodeToken: process.env.NODE_TOKEN || 'dev-node-token-change-me',
  /** Interval poll yang diminta server ke ESP (detik). */
  pollIntervalS: int('TELEMETRY_INTERVAL_S', 10),
  /** Node offline jika tidak ada poll selama ini (detik). */
  offlineAfterS: int('OFFLINE_AFTER_S', 45),
};
