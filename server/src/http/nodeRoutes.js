import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const PROTOCOL_VERSION = 1;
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

const configBody = z
  .object({
    sched: z.object({ on: z.string().regex(HHMM), off: z.string().regex(HHMM) }).optional(),
    hold: z.number().int().min(5).max(3600).optional(),
  })
  .refine((b) => b.sched !== undefined || b.hold !== undefined, {
    message: 'isi minimal "sched" atau "hold"',
  });

function safeEqual(a, b) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

function bearerToken(req) {
  const auth = req.headers.authorization || '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

/**
 * REST untuk browser/admin. ESP tidak memakai HTTP lagi (lewat MQTT).
 * Semua route /api/nodes* butuh Bearer API_TOKEN (login user: fase berikutnya).
 */
export function registerNodeRoutes(app, { registry, bridge, config }) {
  app.register(async (api) => {
    api.addHook('onRequest', async (req, reply) => {
      const token = bearerToken(req);
      if (!token || !config.apiToken || !safeEqual(token, config.apiToken)) {
        return reply.code(401).send({ ok: false, err: 'unauthorized' });
      }
    });

    // Daftar semua node + status terakhir
    api.get('/api/nodes', async () => ({ ok: true, nodes: registry.list() }));

    api.get('/api/nodes/:id', async (req, reply) => {
      const snap = registry.snapshot(req.params.id);
      if (!snap) return reply.code(404).send({ ok: false, err: 'node_not_found' });
      return { ok: true, node: snap };
    });

    // Perintah: { "dev": "lampu", "action": "set", "on": true } atau { "dev": "lampu", "action": "auto" }
    api.post('/api/nodes/:id/cmd', async (req, reply) => {
      const nodeId = req.params.id;
      if (!registry.has(nodeId)) return reply.code(404).send({ ok: false, err: 'node_not_found' });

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

    // Jadwal & konfigurasi (retained di broker → ESP menerima lagi saat reconnect)
    api.put('/api/nodes/:id/config', async (req, reply) => {
      const nodeId = req.params.id;
      if (!registry.has(nodeId)) return reply.code(404).send({ ok: false, err: 'node_not_found' });

      const parsed = configBody.safeParse(req.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ ok: false, err: 'invalid_body', detail: parsed.error.flatten() });
      }

      const merged = { ...(registry.getConfig(nodeId) ?? {}), ...parsed.data, v: PROTOCOL_VERSION };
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
