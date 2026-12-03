import Fastify from 'fastify';
import { config } from './config.js';
import { registerNodeRoutes } from './http/nodeRoutes.js';
import { nodeRegistry } from './services/nodeRegistry.js';

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

registerNodeRoutes(app);

app.get('/api/health', async () => ({
  ok: true,
  stage: 0,
  transport: 'http-poll',
  nodesOnline: nodeRegistry.onlineCount(),
  ts: Math.floor(Date.now() / 1000),
}));

try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(
    {
      port: config.port,
      pollIntervalS: config.pollIntervalS,
      nodeTokenSet: Boolean(config.nodeToken),
    },
    'iot-monitor stage 0 ready — HTTP polling (POST /api/node/poll)',
  );
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
