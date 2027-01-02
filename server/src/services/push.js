import { query, isDbAvailable } from '../db/pool.js';
import { fcmSend } from './fcm.js';
import { buildInsights } from './insights.js';
import { usageRange } from './usagePeriod.js';

const TZ = Number(process.env.TZ_OFFSET_MINUTES || 420) * 60;

export async function ensurePushTables() {
  if (!isDbAvailable()) return;
  await query(`CREATE TABLE IF NOT EXISTS push_tokens (
    id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id      INT UNSIGNED NOT NULL,
    token        VARCHAR(512) NOT NULL,
    platform     VARCHAR(16) NOT NULL DEFAULT 'android',
    updated_at   INT UNSIGNED NOT NULL DEFAULT (UNIX_TIMESTAMP()),
    PRIMARY KEY (id),
    UNIQUE KEY uq_push_token (token),
    KEY idx_push_user (user_id),
    CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  await query(`CREATE TABLE IF NOT EXISTS push_sent (
    user_id     INT UNSIGNED NOT NULL,
    dedupe_key  VARCHAR(190) NOT NULL,
    sent_at     INT UNSIGNED NOT NULL,
    PRIMARY KEY (user_id, dedupe_key)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

export async function savePushToken(userId, token, platform) {
  const t = String(token || '').trim();
  if (!userId || t.length < 20) return;
  await ensurePushTables();
  await query('DELETE FROM push_tokens WHERE token = ?', [t]);
  await query(
    `INSERT INTO push_tokens (user_id, token, platform, updated_at) VALUES (?, ?, ?, UNIX_TIMESTAMP())`,
    [userId, t, platform === 'ios' ? 'ios' : 'android'],
  );
}

export async function deletePushToken(userId, token) {
  const t = String(token || '').trim();
  if (!userId || !t) return;
  await query('DELETE FROM push_tokens WHERE user_id = ? AND token = ?', [userId, t]);
}

async function alreadySent(userId, key) {
  const rows = await query(
    'SELECT dedupe_key FROM push_sent WHERE user_id = ? AND dedupe_key = ? LIMIT 1',
    [userId, key],
  );
  return Boolean(rows?.[0]);
}

async function markSent(userId, key) {
  await query(
    `INSERT INTO push_sent (user_id, dedupe_key, sent_at) VALUES (?, ?, UNIX_TIMESTAMP())
     ON DUPLICATE KEY UPDATE sent_at = VALUES(sent_at)`,
    [userId, key],
  );
}

async function tokensFor(userId) {
  return (await query('SELECT token FROM push_tokens WHERE user_id = ?', [userId])) || [];
}

export async function sendToUser(userId, { title, body, key, data }) {
  if (!isDbAvailable() || !userId || !key) return;
  await ensurePushTables();
  if (await alreadySent(userId, key)) return;
  const tokens = await tokensFor(userId);
  if (!tokens.length) return;
  let delivered = false;
  for (const row of tokens) {
    try {
      const result = await fcmSend({ token: row.token, title, body, data });
      if (result === 'drop') {
        await query('DELETE FROM push_tokens WHERE token = ?', [row.token]);
        continue;
      }
      if (result) delivered = true;
    } catch (e) {
      console.error('[push]', e.message || e);
    }
  }
  if (delivered) await markSent(userId, key);
}

export async function pushNodeStatus(nodeId, event) {
  if (!isDbAvailable()) return;
  const nodes = await query('SELECT name FROM nodes WHERE id = ?', [nodeId]);
  const name = nodes?.[0]?.name || nodeId;
  const online = event === 'came_online';
  const users = await query(
    `SELECT DISTINCT hm.user_id AS userId
     FROM nodes n
     JOIN home_members hm ON hm.home_id = n.home_id
     WHERE n.id = ?`,
    [nodeId],
  );
  const ts = Math.floor(Date.now() / 1000);
  for (const u of users || []) {
    await sendToUser(u.userId, {
      title: online ? `${name} online` : `${name} offline`,
      body: online ? 'Node terhubung kembali' : 'Cek daya dan koneksi',
      key: `status:${nodeId}:${event}:${ts}`,
      data: { nodeId, event },
    });
  }
}

function hourStart(ts) {
  return ts - (ts % 3600);
}

async function usageSum(nodeIds, a, b) {
  if (!nodeIds.length) return 0;
  const nf = `AND node_id IN (${nodeIds.map(() => '?').join(',')})`;
  const r = await query(
    `SELECT COALESCE(SUM(kwh), 0) AS kwh FROM telemetry_hourly WHERE hour_start >= ? AND hour_start < ? ${nf}`,
    [a, b, ...nodeIds],
  );
  return Number(r?.[0]?.kwh || 0);
}

/** Insight pemakaian yang sama dengan halaman notifikasi, dikirim paling sekali per kunci. */
export async function sweepUsagePushes() {
  if (!isDbAvailable()) return;
  await ensurePushTables();
  const users = await query('SELECT DISTINCT user_id AS userId FROM push_tokens');
  const now = Math.floor(Date.now() / 1000);
  const { from: dayStart } = usageRange('day', now, TZ);
  const { from: monthStart } = usageRange('thismonth', now, TZ);
  const thisHour = hourStart(now);

  for (const u of users || []) {
    const homes = await query('SELECT home_id FROM home_members WHERE user_id = ?', [u.userId]);
    if (!homes?.length) continue;
    const ids = homes.map((h) => h.home_id);
    const nodeRows = await query(
      `SELECT id FROM nodes WHERE home_id IN (${ids.map(() => '?').join(',')})`,
      ids,
    );
    const nodeIds = (nodeRows || []).map((n) => n.id);
    if (!nodeIds.length) continue;
    const settings = await query('SELECT monthly_target_kwh FROM user_settings WHERE user_id = ?', [u.userId]);
    const target = Number(settings?.[0]?.monthly_target_kwh) || 300;
    const { daily } = buildInsights(
      {
        todaySoFar: await usageSum(nodeIds, dayStart, thisHour),
        yesterdaySameTime: await usageSum(nodeIds, dayStart - 86400, thisHour - 86400),
        yesterday: await usageSum(nodeIds, dayStart - 86400, dayStart),
        dayBefore: await usageSum(nodeIds, dayStart - 2 * 86400, dayStart - 86400),
        month: await usageSum(nodeIds, monthStart, now + 1),
        target,
      },
      { dayStart, now },
    );
    for (const item of daily) {
      if (!item?.id) continue;
      await sendToUser(u.userId, {
        title: item.title,
        body: item.sub || '',
        key: `usage:${item.id}:${dayStart}`,
        data: { kind: 'usage' },
      });
    }
  }
}
