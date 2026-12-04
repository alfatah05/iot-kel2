import Fastify from 'fastify';
import { config } from './config.js';
import { registerNodeRoutes } from './http/nodeRoutes.js';
import { registerDataRoutes } from './http/dataRoutes.js';
import { createMqttBridge } from './mqtt/client.js';
import { createNodeRegistry } from './services/nodeRegistry.js';
import { initDb, closeDb, isDbAvailable, getDbError } from './db/pool.js';

const app = Fastify({
  logger: { level: config.logLevel },
});

if (!config.apiToken) {
  app.log.error('API_TOKEN (atau NODE_TOKEN) belum diisi di .env — server dihentikan');
  process.exit(1);
}
if (config.apiToken === 'dev-node-token-change-me' || config.apiToken === 'ganti-dengan-string-acak-panjang') {
  app.log.warn('API token masih nilai bawaan — ganti sebelum dibuka ke internet');
}

await initDb(app.log);

const registry = createNodeRegistry({
  offlineAfterS: config.offlineAfterS,
  cmdTimeoutMs: config.cmdTimeoutMs,
});
const bridge = createMqttBridge({ config, registry, log: app.log });

registerNodeRoutes(app, { registry, bridge, config });
registerDataRoutes(app, { registry });

app.get('/api/health', async () => ({
  ok: true,
  stage: 2,
  transport: 'mqtt',
  mqttConnected: bridge.isConnected(),
  dbConnected: isDbAvailable(),
  dbError: isDbAvailable() ? null : getDbError() || null,
  db: {
    host: config.db.host,
    name: config.db.name,
    user: config.db.user,
  },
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

try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(
    { port: config.port, host: config.host, mqtt: config.mqtt.url, base: config.mqtt.baseTopic, db: isDbAvailable() },
    'iot-monitor stage 2 ready — MQTT + optional MariaDB',
  );
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
