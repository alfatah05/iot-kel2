import { createHash } from 'node:crypto';
import { z } from 'zod';
import { createAuthGuard } from './authPlugin.js';
import { query, isDbAvailable } from '../db/pool.js';
import { logUserActivity } from '../db/writer.js';
import { configChanges, manualEvent } from '../services/activity.js';
import { hashPassword } from '../services/authCrypto.js';

const PROTOCOL_VERSION = 2;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const cmdBody = z
  .object({
    dev: z.string().min(1).max(64),
    action: z.enum(['set', 'auto']).default('set'),
    on: z.boolean().optional(),
  })
  .refine((b) => b.action !== 'set' || typeof b.on === 'boolean', {
    message: 'field "on" wajib untuk action "set"',
  });

const scheduleItem = z.object({
  id: z.string().max(32).optional(),
  on: z.string().regex(HHMM),
  off: z.string().regex(HHMM),
  enabled: z.boolean().optional().default(true),
  en: z.union([z.boolean(), z.number()]).optional(),
});

const configBody = z
  .object({
    sched: z.object({ on: z.string().regex(HHMM), off: z.string().regex(HHMM) }).optional(),
    schedules: z.array(scheduleItem).min(1).max(8).optional(),
    hold: z.number().int().min(5).max(3600).optional(),
    watt: z.number().min(0.1).max(5000).optional(),
    brightness: z.number().int().min(0).max(100).optional(),
    fadeMs: z.number().int().min(0).max(10000).optional(),
  })
  .refine(
    (b) =>
      b.sched ||
      b.schedules ||
      b.hold !== undefined ||
      b.watt !== undefined ||
      b.brightness !== undefined ||
      b.fadeMs !== undefined,
    { message: 'isi minimal schedules, sched, hold, watt, brightness, atau fadeMs' },
  );

const nameBody = z.object({
  name: z.string().trim().min(1).max(64),
});

const claimBody = z.object({
  nodeId: z.string().min(1).max(32),
  pin: z.string().min(4).max(32),
});

async function getUserHomeIds(userId) {
  if (!isDbAvailable() || !userId) return [];
  const rows = await query(
    `SELECT home_id FROM home_members WHERE user_id = ?`,
    [userId],
  );
  return (rows || []).map((r) => r.home_id);
}

async function userOwnsNode(userId, nodeId) {
  if (!isDbAvailable() || !userId) return false;
  const homes = await getUserHomeIds(userId);
  if (!homes.length) return false;
  const rows = await query(
    `SELECT id FROM nodes WHERE id = ? AND home_id IN (${homes.map(() => '?').join(',')})`,
    [nodeId, ...homes],
  );
  return Boolean(rows?.[0]);
}

async function loadNamesIntoRegistry(registry) {
  if (!isDbAvailable()) return;
  const nodes = (await query('SELECT id, name FROM nodes')) || [];
  for (const r of nodes) {
    if (r.name && r.name !== r.id) registry.setDisplayName(r.id, r.name);
  }
  const devs = (await query('SELECT node_id, device_id, name FROM devices')) || [];
  for (const r of devs) {
    if (r.name && r.name !== r.device_id) registry.setDeviceName(r.node_id, r.device_id, r.name);
  }
}

export function registerNodeRoutes(app, { registry, bridge, config }) {
  const authGuard = createAuthGuard(config);

  app.register(async (api) => {
    api.addHook('onRequest', authGuard);

    api.get('/api/nodes', async (req) => {
      await loadNamesIntoRegistry(registry);
      const all = registry.list();
      if (req.auth?.type === 'api') return { ok: true, nodes: all };
      const homes = await getUserHomeIds(req.auth?.userId);
      if (!homes.length) return { ok: true, nodes: [] };
      const owned = await query(
        `SELECT id FROM nodes WHERE home_id IN (${homes.map(() => '?').join(',')})`,
        homes,
      );
      const ownedIds = new Set((owned || []).map((r) => r.id));
      return { ok: true, nodes: all.filter((n) => ownedIds.has(n.id)) };
    });

    api.get('/api/nodes/:id', async (req, reply) => {
      await loadNamesIntoRegistry(registry);
      const snap = registry.snapshot(req.params.id);
      if (!snap) return reply.code(404).send({ ok: false, err: 'node_not_found' });
      if (req.auth?.type !== 'api' && !(await userOwnsNode(req.auth?.userId, req.params.id))) {
        return reply.code(403).send({ ok: false, err: 'not_owner' });
      }
      return { ok: true, node: snap };
    });

    api.post('/api/nodes/claim', async (req, reply) => {
      if (req.auth?.type !== 'user') {
        return reply.code(403).send({ ok: false, err: 'user_required' });
      }
      if (!isDbAvailable()) {
        return reply.code(503).send({ ok: false, err: 'database_unavailable' });
      }
      const parsed = claimBody.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, err: 'invalid_body' });
      }
      const { nodeId, pin } = parsed.data;
      if (!registry.has(nodeId) && !(await query('SELECT id FROM nodes WHERE id = ?', [nodeId]))?.[0]) {
        return reply.code(404).send({ ok: false, err: 'node_not_seen' });
      }
      const existing = await query('SELECT home_id FROM nodes WHERE id = ?', [nodeId]);
      const row = existing?.[0];
      if (row?.home_id) {
        return reply.code(409).send({ ok: false, err: 'already_claimed' });
      }
      // PIN dicocokkan dengan hash yang dikirim node sendiri
      const expected = registry.getClaimHash(nodeId);
      if (!expected) return reply.code(409).send({ ok: false, err: 'pin_not_ready' });
      const got = createHash('sha256').update(`${nodeId}:${pin}`).digest('hex');
      if (got !== expected) return reply.code(403).send({ ok: false, err: 'bad_pin' });
      const homes = await getUserHomeIds(req.auth.userId);
      const homeId = homes[0];
      if (!homeId) {
        return reply.code(400).send({ ok: false, err: 'no_home' });
      }
      const newHash = hashPassword(pin);
      await query(
        `INSERT INTO nodes (id, name, home_id, claim_pin_hash, claimed_at, last_status, updated_at)
         VALUES (?, ?, ?, ?, UNIX_TIMESTAMP(), 'offline', UNIX_TIMESTAMP())
         ON DUPLICATE KEY UPDATE
           home_id = VALUES(home_id),
           claim_pin_hash = VALUES(claim_pin_hash),
           claimed_at = UNIX_TIMESTAMP(),
           updated_at = UNIX_TIMESTAMP()`,
        [nodeId, nodeId, homeId, newHash],
      );
      return { ok: true, nodeId, homeId };
    });

    api.post('/api/nodes/:id/unclaim', async (req, reply) => {
      if (req.auth?.type !== 'user') {
        return reply.code(403).send({ ok: false, err: 'user_required' });
      }
      if (!isDbAvailable()) {
        return reply.code(503).send({ ok: false, err: 'database_unavailable' });
      }
      const nodeId = req.params.id;
      if (!(await userOwnsNode(req.auth.userId, nodeId))) {
        return reply.code(403).send({ ok: false, err: 'not_owner' });
      }
      await query(
        `UPDATE nodes SET home_id = NULL, claimed_at = NULL, updated_at = UNIX_TIMESTAMP() WHERE id = ?`,
        [nodeId],
      );
      return { ok: true, nodeId };
    });

    api.put('/api/nodes/:id/name', async (req, reply) => {
      const nodeId = req.params.id;
      if (req.auth?.type !== 'api' && !(await userOwnsNode(req.auth?.userId, nodeId))) {
        return reply.code(403).send({ ok: false, err: 'not_owner' });
      }
      if (!registry.has(nodeId)) registry.ensure(nodeId);
      const parsed = nameBody.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, err: 'invalid_body', detail: parsed.error.flatten() });
      }
      const name = parsed.data.name;
      registry.setDisplayName(nodeId, name);
      if (isDbAvailable()) {
        await query(
          `INSERT INTO nodes (id, name, last_seen_at, last_status, updated_at)
           VALUES (?, ?, ?, 'offline', ?)
           ON DUPLICATE KEY UPDATE name = VALUES(name), updated_at = VALUES(updated_at)`,
          [nodeId, name, Math.floor(Date.now() / 1000), Math.floor(Date.now() / 1000)],
        );
      }
      return { ok: true, id: nodeId, name };
    });

    api.put('/api/nodes/:id/devices/:devId/name', async (req, reply) => {
      const nodeId = req.params.id;
      const devId = req.params.devId;
      if (req.auth?.type !== 'api' && !(await userOwnsNode(req.auth?.userId, nodeId))) {
        return reply.code(403).send({ ok: false, err: 'not_owner' });
      }
      if (!registry.has(nodeId)) registry.ensure(nodeId);
      const parsed = nameBody.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, err: 'invalid_body', detail: parsed.error.flatten() });
      }
      const name = parsed.data.name;
      registry.setDeviceName(nodeId, devId, name);
      if (isDbAvailable()) {
        await query(
          `INSERT INTO devices (node_id, device_id, name, device_type, load_kind)
           VALUES (?, ?, ?, 'lamp', 'load')
           ON DUPLICATE KEY UPDATE name = VALUES(name)`,
          [nodeId, devId, name],
        );
      }
      return { ok: true, nodeId, deviceId: devId, name };
    });

    api.post('/api/nodes/:id/cmd', async (req, reply) => {
      const nodeId = req.params.id;
      if (req.auth?.type !== 'api' && !(await userOwnsNode(req.auth?.userId, nodeId))) {
        return reply.code(403).send({ ok: false, err: 'not_owner' });
      }
      if (!registry.has(nodeId)) registry.ensure(nodeId);

      const parsed = cmdBody.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, err: 'invalid_body', detail: parsed.error.flatten() });
      }

      const id = `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      const cmd = { v: PROTOCOL_VERSION, t: 'cmd', id, dev: parsed.data.dev, action: parsed.data.action };
      if (parsed.data.action === 'set') cmd.on = parsed.data.on;

      const before = registry.snapshot(nodeId);
      const event = manualEvent(cmd, before?.devs?.find((d) => d.id === cmd.dev), before?.mode);

      try {
        await bridge.publishCmd(nodeId, cmd);
      } catch (err) {
        app.log.error({ err: err.message }, 'publish cmd failed');
        return reply.code(503).send({ ok: false, err: 'mqtt_unavailable' });
      }
      registry.trackCmd(nodeId, cmd);
      if (event) await logUserActivity(nodeId, cmd.dev, 'manual', event);
      app.log.info({ nodeId, cmd }, 'cmd published');
      return { ok: true, id, pending: true };
    });

    api.put('/api/nodes/:id/config', async (req, reply) => {
      const nodeId = req.params.id;
      if (req.auth?.type !== 'api' && !(await userOwnsNode(req.auth?.userId, nodeId))) {
        return reply.code(403).send({ ok: false, err: 'not_owner' });
      }
      if (!registry.has(nodeId)) registry.ensure(nodeId);

      const parsed = configBody.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, err: 'invalid_body', detail: parsed.error.flatten() });
      }

      const prev = registry.getConfig(nodeId) ?? {};
      const merged = { ...prev, ...parsed.data, v: PROTOCOL_VERSION };

      if (Array.isArray(merged.schedules)) {
        merged.schedules = merged.schedules.map((s, i) => ({
          id: s.id || `s${i + 1}`,
          on: s.on,
          off: s.off,
          enabled: s.enabled !== false && s.en !== 0 && s.en !== false,
        }));
        delete merged.sched;
      } else if (merged.sched) {
        merged.schedules = [
          { id: 's1', on: merged.sched.on, off: merged.sched.off, enabled: true },
        ];
      }

      try {
        await bridge.publishConfig(nodeId, merged);
      } catch (err) {
        app.log.error({ err: err.message }, 'publish config failed');
        return reply.code(503).send({ ok: false, err: 'mqtt_unavailable' });
      }
      registry.setConfig(nodeId, merged);
      const devId = registry.snapshot(nodeId)?.devs?.[0]?.id || null;
      await logUserActivity(nodeId, devId, 'config_saved', { changes: configChanges(prev, merged) });
      return { ok: true, config: merged };
    });
  });
}
