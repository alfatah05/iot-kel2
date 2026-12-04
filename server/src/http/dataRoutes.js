import { timingSafeEqual } from 'node:crypto';
import { query, isDbAvailable } from '../db/pool.js';
import { config } from '../config.js';

const TARIFF = Number(process.env.DEFAULT_TARIFF_PER_KWH || 1444.7);
const TZ = Number(process.env.TZ_OFFSET_MINUTES || 420) * 60;

function fmtKwh(n) {
  return (Math.round(n * 100) / 100).toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}
function fmtRp(kwh) {
  return 'Rp ' + Math.round(kwh * TARIFF).toLocaleString('id-ID');
}
function safeEq(a, b) {
  const ba = Buffer.from(a || '');
  const bb = Buffer.from(b || '');
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb);
}
function bearer(req) {
  const a = req.headers.authorization || '';
  return a.startsWith('Bearer ') ? a.slice(7).trim() : '';
}
function hourStart(ts) {
  return ts - (ts % 3600);
}
function formatTime(ts) {
  if (!ts) return '';
  return new Date(ts * 1000).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });
}
function titleFor(r, data) {
  switch (r.event_kind) {
    case 'turned_on':
      return `${r.device_id || r.node_id} dinyalakan`;
    case 'turned_off':
      return `${r.device_id || r.node_id} dimatikan`;
    case 'came_online':
      return `${r.node_id} online`;
    case 'went_offline':
      return `${r.node_id} offline`;
    case 'cmd':
      return `Perintah ${data?.action || ''} ${data?.on === true ? 'ON' : data?.on === false ? 'OFF' : ''}`.trim();
    default:
      return r.event_kind;
  }
}

export function registerDataRoutes(app, { registry }) {
  app.register(async (api) => {
    api.addHook('onRequest', async (req, reply) => {
      const token = bearer(req);
      if (!token || !config.apiToken || !safeEq(token, config.apiToken)) {
        return reply.code(401).send({ ok: false, err: 'unauthorized' });
      }
    });

    api.get('/api/usage', async (req) => {
      const period = ['day', 'week', 'month'].includes(req.query.period) ? req.query.period : 'day';
      const now = Math.floor(Date.now() / 1000);
      const span = period === 'day' ? 86400 : period === 'week' ? 7 * 86400 : 30 * 86400;
      const from = now - span;

      if (!isDbAvailable()) {
        return {
          ok: true,
          source: 'memory',
          period,
          totalKwh: 0,
          totalKwhLabel: '0',
          totalCost: fmtRp(0),
          bars: [],
          devices: [],
          note: 'database offline',
        };
      }

      const byDev =
        (await query(
          `SELECT node_id, device_id, SUM(kwh) AS kwh
           FROM telemetry_hourly
           WHERE hour_start >= ?
           GROUP BY node_id, device_id
           ORDER BY kwh DESC`,
          [from],
        )) || [];

      const total = byDev.reduce((s, r) => s + Number(r.kwh || 0), 0);
      const devices = byDev.map((r) => {
        const k = Number(r.kwh || 0);
        return {
          nodeId: r.node_id,
          devId: r.device_id,
          name: r.device_id,
          room: r.node_id,
          kwh: fmtKwh(k),
          cost: fmtRp(k),
          pct: total > 0 ? Math.round((k / total) * 100) : 0,
        };
      });

      let bars = [];
      if (period === 'day') {
        const hourly =
          (await query(
            `SELECT hour_start, SUM(kwh) AS kwh FROM telemetry_hourly
             WHERE hour_start >= ? GROUP BY hour_start ORDER BY hour_start`,
            [now - 86400],
          )) || [];
        const map = new Map(hourly.map((h) => [Number(h.hour_start), Number(h.kwh)]));
        const start = hourStart(now - 86400);
        for (let i = 0; i < 24; i++) bars.push(map.get(start + i * 3600) || 0);
      } else {
        const daily =
          (await query(
            `SELECT FLOOR((hour_start + ?) / 86400) AS day_bucket, SUM(kwh) AS kwh
             FROM telemetry_hourly WHERE hour_start >= ?
             GROUP BY day_bucket ORDER BY day_bucket`,
            [TZ, from],
          )) || [];
        bars = daily.map((d) => Number(d.kwh || 0));
      }
      const maxB = Math.max(...bars, 0.001);
      const barsPct = bars.map((b) => Math.round((b / maxB) * 100));

      return {
        ok: true,
        source: 'db',
        period,
        totalKwh: total,
        totalKwhLabel: fmtKwh(total),
        totalCost: fmtRp(total),
        bars: barsPct,
        devices,
      };
    });

    api.get('/api/activity', async (req) => {
      const limit = Math.min(Number(req.query.limit) || 50, 200);
      if (!isDbAvailable()) {
        return { ok: true, source: 'memory', items: [] };
      }

      const rows =
        (await query(
          `SELECT id, node_id, device_id, occurred_at, event_kind, actor, payload_json
           FROM activity_log
           ORDER BY occurred_at DESC
           LIMIT ?`,
          [limit],
        )) || [];

      const items = rows.map((r) => {
        let data = r.payload_json;
        if (typeof data === 'string') {
          try {
            data = JSON.parse(data);
          } catch {
            data = {};
          }
        }
        const kind =
          r.event_kind?.startsWith('turned') || r.event_kind === 'cmd'
            ? 'cmd'
            : r.event_kind?.includes('online') || r.event_kind?.includes('offline')
              ? 'status'
              : 'cmd';
        return {
          id: r.id,
          kind,
          title: titleFor(r, data),
          sub: [r.actor, r.node_id, r.device_id].filter(Boolean).join(' · '),
          ts: r.occurred_at,
          time: formatTime(r.occurred_at),
          nodeId: r.node_id,
        };
      });
      return { ok: true, source: 'db', items };
    });
  });
}
