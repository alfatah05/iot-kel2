import { config } from '../config.js';
import { CloseCode, PROTOCOL_VERSION, helloSchema, parseJsonMessage } from './protocol.js';

/**
 * Hub koneksi ESP32 — Stage 0: auth token + hello / hello_ack.
 * Satu token global (NODE_TOKEN). Multi-node + hash di DB datang di fase berikutnya.
 */
export function registerNodeHub(app) {
  /** @type {Map<string, import('@fastify/websocket').SocketStream['socket']>} */
  const sockets = new Map();

  app.get('/ws/node', { websocket: true }, (socket, req) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';

    if (!token || token !== config.nodeToken) {
      app.log.warn({ ip: req.ip }, 'node ws: unauthorized');
      socket.close(CloseCode.UNAUTHORIZED, 'unauthorized');
      return;
    }

    let nodeKey = null;
    let alive = true;

    app.log.info({ ip: req.ip }, 'node ws: connected (awaiting hello)');

    socket.on('message', (buf) => {
      if (!alive) return;
      const raw = typeof buf === 'string' ? buf : buf.toString('utf8');
      const parsed = parseJsonMessage(raw);
      if (!parsed.ok) {
        app.log.warn({ err: parsed.err }, 'node ws: bad message');
        socket.close(CloseCode.PROTOCOL, parsed.err);
        return;
      }

      const msg = parsed.data;
      if (!msg || typeof msg.t !== 'string') {
        socket.close(CloseCode.PROTOCOL, 'missing_type');
        return;
      }

      if (msg.t === 'hello') {
        const result = helloSchema.safeParse(msg);
        if (!result.success) {
          socket.close(CloseCode.PROTOCOL, 'invalid_hello');
          return;
        }

        nodeKey = 'default';
        const prev = sockets.get(nodeKey);
        if (prev && prev !== socket) {
          try {
            prev.close(CloseCode.REPLACED, 'replaced');
          } catch {
            /* ignore */
          }
        }
        sockets.set(nodeKey, socket);

        const ack = {
          v: PROTOCOL_VERSION,
          t: 'hello_ack',
          now: Math.floor(Date.now() / 1000),
          interval: config.telemetryIntervalS,
        };
        socket.send(JSON.stringify(ack));
        app.log.info(
          { fw: result.data.fw, devs: result.data.devs?.length ?? 0 },
          'node ws: hello_ack sent',
        );
        return;
      }

      if (msg.t === 'telemetry' || msg.t === 'event' || msg.t === 'ack') {
        app.log.debug({ t: msg.t }, 'node ws: message (ignored until stage 1)');
        return;
      }

      app.log.warn({ t: msg.t }, 'node ws: unknown type');
      socket.close(CloseCode.PROTOCOL, 'unknown_type');
    });

    socket.on('close', () => {
      alive = false;
      if (nodeKey && sockets.get(nodeKey) === socket) {
        sockets.delete(nodeKey);
      }
      app.log.info({ nodeKey }, 'node ws: closed');
    });

    socket.on('error', (err) => {
      app.log.warn({ err: err.message }, 'node ws: error');
    });
  });

  return {
    onlineCount() {
      return sockets.size;
    },
  };
}
