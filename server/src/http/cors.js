const DEFAULT_ORIGINS = [
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'https://dewa.nbil.my.id',
  'http://dewa.nbil.my.id',
];

function allowedOrigins() {
  const extra = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ORIGINS, ...extra]);
}

function originOk(origin, allow) {
  if (!origin) return false;
  if (allow.has(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}

/** Web same-origin tidak butuh header ini. Capacitor (https://localhost) butuh. */
export function registerCors(app) {
  const allow = allowedOrigins();
  app.addHook('onRequest', async (req, reply) => {
    const origin = req.headers.origin;
    if (!originOk(origin, allow)) return;
    reply.header('Access-Control-Allow-Origin', origin);
    reply.header('Vary', 'Origin');
    reply.header('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept');
    reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    reply.header('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') {
      return reply.code(204).send();
    }
  });
}
