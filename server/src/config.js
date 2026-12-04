/**
 * Konfigurasi Stage 1 — transport MQTT.
 */
function int(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function str(name, fallback = '') {
  const v = process.env[name];
  if (v === undefined || v === null) return fallback;
  return String(v).trim();
}

const LOG_LEVELS = new Set(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);

export const config = {
  port: int('PORT', 3001),
  host: str('HOST', '127.0.0.1') || '127.0.0.1',

  /**
   * Token REST (browser/admin). ESP auth lewat MQTT, bukan token ini.
   * NODE_TOKEN dibaca sebagai cadangan .env lama.
   */
  apiToken: str('API_TOKEN') || str('NODE_TOKEN'),

  offlineAfterS: int('OFFLINE_AFTER_S', 45),
  cmdTimeoutMs: int('CMD_TIMEOUT_MS', 5000),

  mqtt: {
    url: str('MQTT_URL', 'mqtt://127.0.0.1:1883'),
    username: str('MQTT_USER') || undefined,
    password: str('MQTT_PASS') || undefined,
    baseTopic: str('MQTT_BASE_TOPIC', 'iot') || 'iot',
  },

  /** MariaDB — dibaca kode mulai fase 2. */
  db: {
    host: str('DB_HOST', '127.0.0.1'),
    port: int('DB_PORT', 3306),
    name: str('DB_NAME', 'iot_monitor'),
    user: str('DB_USER', 'iot_app'),
    password: str('DB_PASS'),
    pool: int('DB_POOL', 5),
  },

  logLevel: (() => {
    const l = str('LOG_LEVEL', 'info').toLowerCase();
    return LOG_LEVELS.has(l) ? l : 'info';
  })(),
};
