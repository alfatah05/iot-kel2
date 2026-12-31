import { z } from 'zod';
import { createAuthGuard } from './authPlugin.js';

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

export function registerNodeRoutes(app, { registry, bridge, config }) {
  const authGuard = createAuthGuard(config);

  app.register(async (api) => {
    api.addHook('onRequest', authGuard);

    api.get('/api/nodes', async () => ({ ok: true, nodes: registry.list() }));

    api.get('/api/nodes/:id', async (req, reply) => {
      const snap = registry.snapshot(req.params.id);
      if (!snap) return reply.code(404).send({ ok: false, err: 'node_not_found' });
      return { ok: true, node: snap };
    });

    api.post('/api/nodes/:id/cmd', async (req, reply) => {
      const nodeId = req.params.id;
      if (!registry.has(nodeId)) registry.ensure(nodeId);

      const parsed = cmdBody.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, err: 'invalid_body', detail: parsed.error.flatten() });
      }

      const id = `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      const cmd = { v: PROTOCOL_VERSION, t: 'cmd', id, dev: parsed.data.dev, action: parsed.data.action };
      if (parsed.data.action === 'set') cmd.on = parsed.data.on;

      try {
        await bridge.publishCmd(nodeId, cmd);
      } catch (err) {
        app.log.error({ err: err.message }, 'publish cmd failed');
        return reply.code(503).send({ ok: false, err: 'mqtt_unavailable' });
      }
      registry.trackCmd(nodeId, cmd);
      app.log.info({ nodeId, cmd }, 'cmd published');
      return { ok: true, id, pending: true };
    });

    api.put('/api/nodes/:id/config', async (req, reply) => {
      const nodeId = req.params.id;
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
        if (merged.schedules[0]) {
          merged.sched = { on: merged.schedules[0].on, off: merged.schedules[0].off };
        }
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
      return { ok: true, config: merged };
    });
  });
}
