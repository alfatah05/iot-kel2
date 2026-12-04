import { timingSafeEqual } from 'node:crypto';
import { verifyToken } from '../services/authCrypto.js';

function bearer(req) {
  const a = req.headers.authorization || '';
  return a.startsWith('Bearer ') ? a.slice(7).trim() : '';
}

function safeEq(a, b) {
  const ba = Buffer.from(a || '');
  const bb = Buffer.from(b || '');
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb);
}

/** Accepts API_TOKEN (ops) or user JWT. Sets req.auth */
export function createAuthGuard(config) {
  return async function authGuard(req, reply) {
    const token = bearer(req);
    if (!token) {
      return reply.code(401).send({ ok: false, err: 'unauthorized' });
    }
    if (config.apiToken && safeEq(token, config.apiToken)) {
      req.auth = { type: 'api' };
      return;
    }
    const secret = config.jwtSecret || config.apiToken;
    const payload = verifyToken(token, secret);
    if (payload?.sub) {
      req.auth = {
        type: 'user',
        userId: Number(payload.sub),
        email: payload.email || null,
      };
      return;
    }
    return reply.code(401).send({ ok: false, err: 'unauthorized' });
  };
}
