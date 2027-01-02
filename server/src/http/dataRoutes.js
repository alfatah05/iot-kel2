import { query, isDbAvailable } from '../db/pool.js';
import { createAuthGuard } from './authPlugin.js';
import { buildInsights } from '../services/insights.js';
import { ACTIVITY_KINDS, describe } from '../services/activity.js';
import { usageRange, fillBuckets, slotRange } from '../services/usagePeriod.js';

const TARIFF = Number(process.env.DEFAULT_TARIFF_PER_KWH || 1444.7);
const TZ = Number(process.env.TZ_OFFSET_MINUTES || 420) * 60;

function fmtKwh(n) {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  const digits = abs > 0 && abs < 0.01 ? 4 : abs < 1 ? 3 : 2;
  return v.toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
function fmtRp(kwh, tariff = TARIFF) {
  return 'Rp ' + Math.round(kwh * tariff).toLocaleString('id-ID');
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

async function getUserNodeIds(userId) {
  if (!isDbAvailable() || !userId) return [];
  const homes = await query('SELECT home_id FROM home_members WHERE user_id = ?', [userId]);
  if (!homes?.length) return [];
  const ids = homes.map((h) => h.home_id);
  const nodes = await query(
    `SELECT id FROM nodes WHERE home_id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  return (nodes || []).map((n) => n.id);
}

export function registerDataRoutes(app, { config }) {
  const authGuard = createAuthGuard(config);

  app.register(async (api) => {
    api.addHook('onRequest', authGuard);

    api.get('/api/usage', async (req) => {
      const period = ['day', 'week', 'month', 'thismonth'].includes(req.query.period) ? req.query.period : 'day';
      const now = Math.floor(Date.now() / 1000);
      const range = usageRange(period, now, TZ);
      const { from } = range;
      const slot = slotRange(range, req.query.slot, now, TZ);

      if (!isDbAvailable()) {
        return {
          ok: true,
          source: 'memory',
          period,
          totalKwh: 0,
          totalKwhLabel: '0,000',
          totalCost: fmtRp(0),
          bars: [],
          axis: range.axis,
          devices: [],
          note: 'database offline',
        };
      }

      let tariff = TARIFF;
      if (req.auth?.userId) {
        const s = await query('SELECT tariff_per_kwh FROM user_settings WHERE user_id = ?', [req.auth.userId]);
        tariff = Number(s?.[0]?.tariff_per_kwh) || TARIFF;
      }

      const nodeIds = req.auth?.type === 'api' ? null : await getUserNodeIds(req.auth?.userId);
      const nodeFilter = nodeIds && nodeIds.length
        ? `AND d.node_id IN (${nodeIds.map(() => '?').join(',')})`
        : nodeIds ? 'AND 1=0' : '';

      const byDev =
        (await query(
          `SELECT d.node_id, d.device_id, d.name, n.name AS node_name,
                  COALESCE(SUM(t.kwh), 0) AS kwh, COALESCE(SUM(t.on_seconds), 0) AS on_s
           FROM devices d
           LEFT JOIN nodes n ON n.id = d.node_id
           LEFT JOIN telemetry_hourly t
             ON t.node_id = d.node_id AND t.device_id = d.device_id
             AND t.hour_start >= ? AND t.hour_start < ?
           WHERE 1=1 ${nodeFilter}
           GROUP BY d.node_id, d.device_id, d.name, n.name
           ORDER BY kwh DESC, on_s DESC`,
          [slot ? slot.from : from, slot ? slot.to : now + 1, ...(nodeIds || [])],
        )) || [];

      const total = byDev.reduce((s, r) => s + Number(r.kwh || 0), 0);
      const devices = byDev.map((r) => {
        const k = Number(r.kwh || 0);
        return {
          nodeId: r.node_id,
          devId: r.device_id,
          name: r.name || r.device_id,
          room: r.node_name || r.node_id,
          kwh: fmtKwh(k),
          kwhValue: k,
          cost: fmtRp(k, tariff),
          onSeconds: Number(r.on_s || 0),
          pct: total > 0 ? Math.round((k / total) * 100) : 0,
        };
      });

      const hourFilter = nodeIds && nodeIds.length
        ? `AND node_id IN (${nodeIds.map(() => '?').join(',')})`
        : nodeIds ? 'AND 1=0' : '';
      const hourly =
        (await query(
          `SELECT hour_start, SUM(kwh) AS kwh FROM telemetry_hourly
           WHERE hour_start >= ? ${hourFilter} GROUP BY hour_start`,
          [from, ...(nodeIds || [])],
        )) || [];
      const bars = fillBuckets(hourly, range);
      const maxB = Math.max(...bars, 0.001);
      const barsPct = bars.map((b) => Math.round((b / maxB) * 100));

      return {
        ok: true,
        source: 'db',
        period,
        totalKwh: total,
        totalKwhLabel: fmtKwh(total),
        totalCost: fmtRp(total, tariff),
        totalCostValue: total * tariff,
        bars: barsPct,
        axis: range.axis,
        slot: slot && { index: slot.index, label: slot.label, hours: slot.hours },
        devices,
      };
    });

    api.get('/api/notifications', async (req) => {
      const now = Math.floor(Date.now() / 1000);
      if (!isDbAvailable()) return { ok: true, source: 'memory', items: [], alerts: [] };

      const nodeIds = req.auth?.type === 'api' ? null : await getUserNodeIds(req.auth?.userId);
      const nf = nodeIds && nodeIds.length
        ? `AND node_id IN (${nodeIds.map(() => '?').join(',')})`
        : nodeIds ? 'AND 1=0' : '';

      const { from: dayStart } = usageRange('day', now, TZ);
      const { from: monthStart } = usageRange('thismonth', now, TZ);
      const sum = async (a, b) => {
        const r = await query(
          `SELECT COALESCE(SUM(kwh), 0) AS kwh FROM telemetry_hourly WHERE hour_start >= ? AND hour_start < ? ${nf}`,
          [a, b, ...(nodeIds || [])],
        );
        return Number(r?.[0]?.kwh || 0);
      };
      const thisHour = hourStart(now);

      let target = 300;
      if (req.auth?.userId) {
        const s = await query('SELECT monthly_target_kwh FROM user_settings WHERE user_id = ?', [req.auth.userId]);
        target = Number(s?.[0]?.monthly_target_kwh) || target;
      }

      const { daily, alerts } = buildInsights(
        {
          todaySoFar: await sum(dayStart, thisHour),
          yesterdaySameTime: await sum(dayStart - 86400, thisHour - 86400),
          yesterday: await sum(dayStart - 86400, dayStart),
          dayBefore: await sum(dayStart - 2 * 86400, dayStart - 86400),
          month: await sum(monthStart, now + 1),
          target,
        },
        { dayStart, now },
      );

      const actFilter = nodeIds && nodeIds.length
        ? `AND a.node_id IN (${nodeIds.map(() => '?').join(',')})`
        : nodeIds ? 'AND 1=0' : '';
      const rows =
        (await query(
          `SELECT a.id, a.node_id, a.occurred_at, a.event_kind, n.name
           FROM activity_log a LEFT JOIN nodes n ON n.id = a.node_id
           WHERE a.event_kind IN ('came_online', 'went_offline') AND a.occurred_at >= ? ${actFilter}
           ORDER BY a.occurred_at DESC LIMIT 50`,
          [now - 7 * 86400, ...(nodeIds || [])],
        )) || [];
      const events = rows.map((r) => ({
        id: `ev-${r.id}`,
        kind: r.event_kind === 'came_online' ? 'online' : 'offline',
        ts: r.occurred_at,
        title: `${r.name || r.node_id} ${r.event_kind === 'came_online' ? 'online' : 'offline'}`,
        sub: `Node ${r.node_id}`,
      }));

      const items = [...daily, ...events].sort((a, b) => b.ts - a.ts);
      return { ok: true, source: 'db', items, alerts };
    });

    api.get('/api/activity', async (req) => {
      const limit = Math.max(1, Math.min(Math.floor(Number(req.query.limit)) || 50, 200));
      if (!isDbAvailable()) {
        return { ok: true, source: 'memory', items: [] };
      }

      const nodeIds = req.auth?.type === 'api' ? null : await getUserNodeIds(req.auth?.userId);
      const actFilter = nodeIds && nodeIds.length
        ? `AND a.node_id IN (${nodeIds.map(() => '?').join(',')})`
        : nodeIds ? 'AND 1=0' : '';

      const rows =
        (await query(
          `SELECT a.id, a.node_id, a.occurred_at, a.event_kind, a.payload_json,
                  n.name AS node_name, d.name AS device_name, d.device_id
           FROM activity_log a
           LEFT JOIN nodes n ON n.id = a.node_id
           LEFT JOIN devices d ON d.node_id = a.node_id AND d.device_id = a.device_id
           WHERE a.event_kind IN (${ACTIVITY_KINDS.map(() => '?').join(',')}) ${actFilter}
           ORDER BY a.occurred_at DESC, a.id DESC LIMIT ${limit}`,
          [...ACTIVITY_KINDS, ...(nodeIds || [])],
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
        const alias = r.device_name && r.device_name !== r.device_id ? r.device_name : null;
        const name = alias || r.node_name || r.node_id;
        const { group, title, detail } = describe(r.event_kind, data, name);
        return {
          id: r.id,
          kind: group,
          event: r.event_kind,
          title,
          sub: detail || `Node ${r.node_id}`,
          ts: r.occurred_at,
          time: formatTime(r.occurred_at),
          nodeId: r.node_id,
        };
      });
      return { ok: true, source: 'db', items };
    });
  });
}
