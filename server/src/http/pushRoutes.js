import { z } from 'zod';
import { createAuthGuard } from './authPlugin.js';
import { savePushToken, deletePushToken } from '../services/push.js';

const bodySchema = z.object({
  token: z.string().min(20).max(512),
  platform: z.enum(['android', 'ios']).optional(),
});

export function registerPushRoutes(app, { config }) {
  const authGuard = createAuthGuard(config);

  app.post('/api/push/register', { preHandler: authGuard }, async (req, reply) => {
    if (req.auth?.type !== 'user') return reply.code(403).send({ ok: false, err: 'user_required' });
    const parsed = bodySchema.safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ ok: false, err: 'invalid_body' });
    await savePushToken(req.auth.userId, parsed.data.token, parsed.data.platform || 'android');
    return { ok: true };
  });

  app.post('/api/push/unregister', { preHandler: authGuard }, async (req, reply) => {
    if (req.auth?.type !== 'user') return reply.code(403).send({ ok: false, err: 'user_required' });
    const parsed = bodySchema.safeParse(req.body ?? {});
    if (!parsed.success) return reply.code(400).send({ ok: false, err: 'invalid_body' });
    await deletePushToken(req.auth.userId, parsed.data.token);
    return { ok: true };
  });
}
