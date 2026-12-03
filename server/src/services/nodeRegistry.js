import { config } from '../config.js';

/**
 * State in-memory Stage 0 (belum DB).
 * - lastSeen / lastPayload per node
 * - antrian perintah menunggu dijemput saat poll
 */
const nodes = new Map();

function ensure(nodeId = 'default') {
  if (!nodes.has(nodeId)) {
    nodes.set(nodeId, {
      id: nodeId,
      lastSeenAt: 0,
      lastPayload: null,
      fw: null,
      cmds: [],
    });
  }
  return nodes.get(nodeId);
}

export const nodeRegistry = {
  touch(nodeId, payload) {
    const n = ensure(nodeId);
    n.lastSeenAt = Math.floor(Date.now() / 1000);
    n.lastPayload = payload;
    if (payload?.fw) n.fw = payload.fw;
    return n;
  },

  /** Ambil semua cmd tertunda lalu kosongkan antrian. */
  takeCommands(nodeId = 'default') {
    const n = ensure(nodeId);
    const out = n.cmds.slice();
    n.cmds = [];
    return out;
  },

  /** Enqueue perintah (dari API debug / nanti dari user). */
  enqueueCmd(nodeId, cmd) {
    const n = ensure(nodeId);
    n.cmds.push(cmd);
    return n.cmds.length;
  },

  isOnline(nodeId = 'default') {
    const n = nodes.get(nodeId);
    if (!n || !n.lastSeenAt) return false;
    return Math.floor(Date.now() / 1000) - n.lastSeenAt <= config.offlineAfterS;
  },

  onlineCount() {
    let c = 0;
    for (const id of nodes.keys()) {
      if (this.isOnline(id)) c++;
    }
    return c;
  },

  snapshot(nodeId = 'default') {
    const n = nodes.get(nodeId);
    if (!n) return null;
    return {
      id: n.id,
      online: this.isOnline(nodeId),
      lastSeenAt: n.lastSeenAt,
      fw: n.fw,
      pendingCmds: n.cmds.length,
      lastPayload: n.lastPayload,
    };
  },
};
