import { z } from 'zod';
import { config } from '../config.js';
import { nodeRegistry } from '../services/nodeRegistry.js';

const PROTOCOL_VERSION = 1;

const deviceReading = z.object({
  id: z.string().min(1).max(64),
  w: z.number().optional(),
  v: z.number().optional(),
  a: z.number().optional(),
  kwh: z.number().optional(),
  on: z.boolean().optional(),
  temp: z.number().optional(),
});

const pollBody = z.object({
  fw: z.string().max(32).optional(),
  seq: z.number().int().optional(),
  devs: z.array(deviceReading).max(32).optional(),
  /** Ack perintah yang sudah dijalankan (dari poll sebelumnya). */
  acks: z
    .array(
      z.object({
        id: z.string(),
        dev: z.string().optional(),
        ok: z.boolean(),
        on: z.boolean().optional(),
        err: z.string().optional(),
      }),
    )
    .max(16)
    .optional(),
});

function bearerToken(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
}

/**
 * Route node polling — ESP memanggil ini tiap interval.
 */
export function registerNodeRoutes(app) {
  /**
   * POST /api/node/poll
   * ESP mengirim telemetri (+ optional acks), server membalas perintah tertunda.
   */
  app.post('/api/node/poll', async (req, reply) => {
    const token = bearerToken(req);
    if (!token || token !== config.nodeToken) {
      return reply.code(401).send({ ok: false, err: 'unauthorized' });
    }

    const parsed = pollBody.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ ok: false, err: 'invalid_body', detail: parsed.error.flatten() });
    }

    const body = parsed.data;
    const nodeId = 'default';

    if (body.acks?.length) {
      app.log.info({ acks: body.acks }, 'node poll: acks');
    }

    nodeRegistry.touch(nodeId, body);
    app.log.debug(
      { seq: body.seq, devs: body.devs?.length ?? 0 },
      'node poll: telemetry',
    );

    const cmds = nodeRegistry.takeCommands(nodeId);

    return {
      v: PROTOCOL_VERSION,
      now: Math.floor(Date.now() / 1000),
      interval: config.pollIntervalS,
      cmds,
    };
  });

  /**
   * GET /api/node/status — debug Stage 0 (tanpa auth ketat; production nanti diproteksi).
   */
  app.get('/api/node/status', async () => {
    return {
      ok: true,
      online: nodeRegistry.isOnline('default'),
      onlineCount: nodeRegistry.onlineCount(),
      node: nodeRegistry.snapshot('default'),
    };
  });

  /**
   * POST /api/node/cmd — enqueue perintah untuk dijemput ESP saat poll berikutnya.
   * Stage 0: pakai Bearer NODE_TOKEN (nanti diganti sesi user).
   *
   * Body: { "dev": "teras", "action": "set", "on": false }
   */
  app.post('/api/node/cmd', async (req, reply) => {
    const token = bearerToken(req);
    if (!token || token !== config.nodeToken) {
      return reply.code(401).send({ ok: false, err: 'unauthorized' });
    }

    const schema = z.object({
      dev: z.string().min(1).max(64),
      action: z.literal('set').default('set'),
      on: z.boolean(),
      id: z.string().max(32).optional(),
    });
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ ok: false, err: 'invalid_body' });
    }

    const id = parsed.data.id || `c_${Date.now().toString(36)}`;
    const cmd = {
      v: PROTOCOL_VERSION,
      t: 'cmd',
      id,
      dev: parsed.data.dev,
      action: 'set',
      on: parsed.data.on,
    };
    nodeRegistry.enqueueCmd('default', cmd);
    app.log.info({ cmd }, 'node cmd enqueued');

    return { ok: true, id, pending: true };
  });
}
