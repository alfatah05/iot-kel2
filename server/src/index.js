import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { config } from './config.js';
import { registerNodeHub } from './ws/nodeHub.js';

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

await app.register(websocket);

const nodeHub = registerNodeHub(app);

app.get('/api/health', async () => ({
  ok: true,
  stage: 0,
  nodesOnline: nodeHub.onlineCount(),
  ts: Math.floor(Date.now() / 1000),
}));

// Placeholder client WS — penuh di fase berikutnya
app.get('/ws/client', { websocket: true }, (socket) => {
  socket.close(4001, 'not_implemented_stage0');
});

try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(
    { port: config.port, nodeTokenSet: Boolean(config.nodeToken) },
    'iot-monitor server stage 0 ready — try GET /api/health and /ws/node',
  );
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
