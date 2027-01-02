import { z } from 'zod';
import { query, isDbAvailable } from '../db/pool.js';
import { hashPassword, verifyPassword, signToken } from '../services/authCrypto.js';
import { createAuthGuard } from './authPlugin.js';

const loginBody = z.object({
  email: z.string().email().max(190),
  password: z.string().min(6).max(128),
});

const registerBody = z.object({
  email: z.string().email().max(190),
  password: z.string().min(6).max(128),
  displayName: z.string().min(1).max(100).optional(),
});

export function registerAuthRoutes(app, { config }) {
  const jwtSecret = config.jwtSecret || config.apiToken;
  const authGuard = createAuthGuard(config);

  app.post('/api/auth/login', async (req, reply) => {
    if (!isDbAvailable()) {
      return reply.code(503).send({ ok: false, err: 'database_unavailable' });
    }
    const parsed = loginBody.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ ok: false, err: 'invalid_body' });
    }
    const email = parsed.data.email.toLowerCase().trim();
    const rows = await query(
      `SELECT id, email, password_hash, display_name, is_active FROM users WHERE email = ? LIMIT 1`,
      [email],
    );
    const user = rows?.[0];
    if (!user || !user.is_active || !verifyPassword(parsed.data.password, user.password_hash)) {
      return reply.code(401).send({ ok: false, err: 'invalid_credentials' });
    }
    const token = signToken(
      { sub: String(user.id), email: user.email, name: user.display_name || null },
      jwtSecret,
    );
    return {
      ok: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name || user.email.split('@')[0],
      },
    };
  });

  /** Registrasi terbuka — setiap akun baru mendapat home sendiri */
  app.post('/api/auth/register', async (req, reply) => {
    if (!isDbAvailable()) {
      return reply.code(503).send({ ok: false, err: 'database_unavailable' });
    }
    const parsed = registerBody.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ ok: false, err: 'invalid_body' });
    }
    const email = parsed.data.email.toLowerCase().trim();
    const existing = await query(`SELECT id FROM users WHERE email = ?`, [email]);
    if (existing?.[0]) {
      return reply.code(409).send({ ok: false, err: 'email_taken' });
    }
    const hash = hashPassword(parsed.data.password);
    const name = parsed.data.displayName || email.split('@')[0];
    const result = await query(
      `INSERT INTO users (email, password_hash, display_name) VALUES (?, ?, ?)`,
      [email, hash, name],
    );
    let userId = result?.insertId;
    if (!userId) {
      const again = await query(`SELECT id FROM users WHERE email = ?`, [email]);
      userId = again?.[0]?.id;
    }
    if (!userId) return reply.code(500).send({ ok: false, err: 'insert_failed' });

    await query(
      `INSERT INTO user_settings (user_id) VALUES (?) ON DUPLICATE KEY UPDATE user_id = user_id`,
      [userId],
    );
    const homeRes = await query(
      `INSERT INTO homes (owner_user_id, name) VALUES (?, 'Rumah Utama')`,
      [userId],
    );
    const homeId = homeRes?.insertId;
    if (homeId) {
      await query(
        `INSERT IGNORE INTO home_members (home_id, user_id, role) VALUES (?, ?, 'owner')`,
        [homeId, userId],
      );
      await query(
        `UPDATE user_settings SET default_home_id = ? WHERE user_id = ?`,
        [homeId, userId],
      );
    }

    const token = signToken({ sub: String(userId), email, name }, jwtSecret);
    return {
      ok: true,
      token,
      user: { id: userId, email, displayName: name },
      bootstrapped: true,
    };
  });

  app.get('/api/auth/me', { preHandler: authGuard }, async (req, reply) => {
    if (req.auth?.type === 'api') {
      return { ok: true, user: { id: 0, email: 'api-token', displayName: 'API' }, authType: 'api' };
    }
    if (!isDbAvailable()) {
      return {
        ok: true,
        user: {
          id: req.auth.userId,
          email: req.auth.email,
          displayName: req.auth.email?.split('@')[0],
        },
      };
    }
    const rows = await query(
      `SELECT id, email, display_name FROM users WHERE id = ? AND is_active = 1`,
      [req.auth.userId],
    );
    const u = rows?.[0];
    if (!u) return reply.code(401).send({ ok: false, err: 'unauthorized' });
    return {
      ok: true,
      token: signToken({ sub: String(u.id), email: u.email, name: u.display_name || null }, jwtSecret),
      user: { id: u.id, email: u.email, displayName: u.display_name || u.email.split('@')[0] },
    };
  });

  app.get('/api/settings', { preHandler: authGuard }, async (req) => {
    const defaults = {
      tariffPerKwh: Number(process.env.DEFAULT_TARIFF_PER_KWH || 1444.7),
      monthlyTargetKwh: 300,
      voltage: 220,
      homeName: 'Rumah Utama',
    };
    if (!isDbAvailable() || req.auth?.type === 'api') {
      return { ok: true, settings: defaults, source: 'default' };
    }
    const rows = await query(
      `SELECT s.tariff_per_kwh, s.monthly_target_kwh, h.name AS home_name
       FROM user_settings s
       LEFT JOIN homes h ON h.id = s.default_home_id
       WHERE s.user_id = ? LIMIT 1`,
      [req.auth.userId],
    );
    const r = rows?.[0];
    if (!r) {
      await query(
        `INSERT INTO user_settings (user_id) VALUES (?) ON DUPLICATE KEY UPDATE user_id = user_id`,
        [req.auth.userId],
      );
      return { ok: true, settings: defaults, source: 'default' };
    }
    const volt = await query('SELECT voltage FROM user_settings WHERE user_id = ?', [req.auth.userId]);
    return {
      ok: true,
      source: 'db',
      settings: {
        tariffPerKwh: Number(r.tariff_per_kwh),
        monthlyTargetKwh: Number(r.monthly_target_kwh),
        voltage: Number(volt?.[0]?.voltage) || 220,
        homeName: r.home_name || 'Rumah Utama',
      },
    };
  });

  app.put('/api/settings', { preHandler: authGuard }, async (req, reply) => {
    if (req.auth?.type !== 'user') {
      return reply.code(403).send({ ok: false, err: 'user_required' });
    }
    if (!isDbAvailable()) {
      return reply.code(503).send({ ok: false, err: 'database_unavailable' });
    }
    const tariff = Number(req.body?.tariffPerKwh);
    const target = Number(req.body?.monthlyTargetKwh);
    await query(
      `INSERT INTO user_settings (user_id, tariff_per_kwh, monthly_target_kwh, updated_at)
       VALUES (?, ?, ?, UNIX_TIMESTAMP())
       ON DUPLICATE KEY UPDATE
         tariff_per_kwh = VALUES(tariff_per_kwh),
         monthly_target_kwh = VALUES(monthly_target_kwh),
         updated_at = UNIX_TIMESTAMP()`,
      [
        req.auth.userId,
        tariff > 0 ? tariff : 1444.7,
        target > 0 ? target : 300,
      ],
    );
    const voltage = Number(req.body?.voltage);
    if (voltage >= 100 && voltage <= 260) {
      const saved = await query('UPDATE user_settings SET voltage = ? WHERE user_id = ?', [voltage, req.auth.userId]);
      if (!saved) return reply.code(500).send({ ok: false, err: 'Tegangan gagal disimpan (jalankan 03_add_voltage.sql)' });
    }
    return { ok: true };
  });
}

export { createAuthGuard };
