/**
 * Konfigurasi Stage 1 — transport MQTT.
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

  /**
   * Token untuk REST API (browser/admin → server). ESP tidak memakainya lagi:
   * ESP berautentikasi ke broker MQTT. NODE_TOKEN lama tetap dibaca agar .env lama jalan.
   */
  apiToken: process.env.API_TOKEN || process.env.NODE_TOKEN || '',

  /** Node dianggap offline jika tidak ada pesan selama ini (detik). */
  offlineAfterS: int('OFFLINE_AFTER_S', 45),
  /** Perintah tanpa ack lebih lama dari ini ditandai timeout (ms). */
  cmdTimeoutMs: int('CMD_TIMEOUT_MS', 5000),

  mqtt: {
    url: process.env.MQTT_URL || 'mqtt://127.0.0.1:1883',
    username: process.env.MQTT_USER || undefined,
    password: process.env.MQTT_PASS || undefined,
    /** Awalan topik: <base>/<nodeId>/<telemetry|status|cmd|ack|config> */
    baseTopic: process.env.MQTT_BASE_TOPIC || 'iot',
  },
};
