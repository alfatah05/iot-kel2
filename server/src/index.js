import Fastify from 'fastify';
import { config } from './config.js';
import { registerNodeRoutes } from './http/nodeRoutes.js';
import { registerDataRoutes } from './http/dataRoutes.js';
import { registerAuthRoutes } from './http/authRoutes.js';
import { registerCors } from './http/cors.js';
import { registerPushRoutes } from './http/pushRoutes.js';
import { createMqttBridge } from './mqtt/client.js';
import { createNodeRegistry } from './services/nodeRegistry.js';
import { initDb, closeDb, isDbAvailable, getDbError } from './db/pool.js';
import { ensurePushTables, sweepUsagePushes } from './services/push.js';

const app = Fastify({ logger: { level: config.logLevel } });

if (!config.apiToken) {
  app.log.error('API_TOKEN belum diisi di .env');
  process.exit(1);
}

await initDb(app.log);
await ensurePushTables().catch((err) => app.log.warn({ err: err.message }, 'push tables'));

const registry = createNodeRegistry({
  offlineAfterS: config.offlineAfterS,
  cmdTimeoutMs: config.cmdTimeoutMs,
});
const bridge = createMqttBridge({ config, registry, log: app.log });

registerCors(app);
registerAuthRoutes(app, { config });
registerPushRoutes(app, { config });
registerNodeRoutes(app, { registry, bridge, config });
registerDataRoutes(app, { config });

app.get('/api/health', async () => ({
  ok: true,
  stage: 3,
  build: 'fix-v8',
  transport: 'mqtt',
  mqttConnected: bridge.isConnected(),
  dbConnected: isDbAvailable(),
  dbError: isDbAvailable() ? null : getDbError() || null,
  auth: 'user-jwt+api-token',
  nodesOnline: registry.onlineCount(),
  ts: Math.floor(Date.now() / 1000),
}));

async function shutdown(signal) {
  app.log.info({ signal }, 'shutting down');
  await bridge.close();
  await closeDb();
  await app.close();
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

const pushTimer = setInterval(() => {
  sweepUsagePushes().catch((err) => app.log.warn({ err: err.message }, 'push sweep'));
}, 30 * 60 * 1000);
pushTimer.unref?.();
setTimeout(() => {
  sweepUsagePushes().catch((err) => app.log.warn({ err: err.message }, 'push sweep'));
}, 20_000).unref?.();

try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(
    { port: config.port, mqtt: config.mqtt.url, db: isDbAvailable(), stage: 3 },
    'iot-monitor stage 3 — MQTT + MariaDB + user auth',
  );
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
