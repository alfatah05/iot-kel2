/**
 * State in-memory per node (ESP32). Node didaftarkan otomatis saat pertama kali
 * mengirim pesan, jadi menambah ESP baru tidak perlu mengubah kode server.
 */
const NODE_ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
const MAX_NODES = 200;
const MAX_CMD_LOG = 20;

export function isValidNodeId(id) {
  return typeof id === 'string' && NODE_ID_RE.test(id);
}

export function createNodeRegistry({
  offlineAfterS = 45,
  cmdTimeoutMs = 5000,
  nowFn = () => Math.floor(Date.now() / 1000),
} = {}) {
  const nodes = new Map();

  function ensure(nodeId) {
    if (!isValidNodeId(nodeId)) return null;
    let n = nodes.get(nodeId);
    if (!n) {
      if (nodes.size >= MAX_NODES) return null;
      n = {
        id: nodeId,
        displayName: null, // nama tampilan (bisa diubah di web)
        lastSeenAt: 0,
        status: null,
        fw: null,
        mode: null,
        rssi: null,
        devs: [],
        deviceNames: {}, // deviceId -> displayName
        config: null,
        claimHash: null, // sha256(nodeId:pin) dari node, tidak ikut snapshot
        cmds: new Map(),
      };
      nodes.set(nodeId, n);
    }
    return n;
  }

  function isOnline(nodeId) {
    const n = nodes.get(nodeId);
    if (!n || !n.lastSeenAt) return false;
    if (n.status === 'offline') return false;
    return nowFn() - n.lastSeenAt <= offlineAfterS;
  }

  function cmdState(c) {
    if (c.state === 'pending' && Date.now() - c.sentAtMs > cmdTimeoutMs) return 'timeout';
    return c.state;
  }

  return {
    ensure,

    touch(nodeId, payload) {
      const n = ensure(nodeId);
      if (!n) return null;
      n.lastSeenAt = nowFn();
      if (payload.fw) n.fw = payload.fw;
      if (payload.mode) n.mode = payload.mode;
      if (typeof payload.rssi === 'number') n.rssi = payload.rssi;
      if (Array.isArray(payload.devs)) {
        n.devs = payload.devs.map((d) => ({
          ...d,
          name: n.deviceNames[d.id] || d.id,
        }));
      }
      return n;
    },

    setStatus(nodeId, status) {
      const n = ensure(nodeId);
      if (!n) return null;
      n.status = status;
      if (status === 'online') n.lastSeenAt = nowFn();
      return n;
    },

    setDisplayName(nodeId, name) {
      const n = ensure(nodeId);
      if (!n) return null;
      n.displayName = name || null;
      return n;
    },

    setDeviceName(nodeId, deviceId, name) {
      const n = ensure(nodeId);
      if (!n || !deviceId) return null;
      if (name) n.deviceNames[deviceId] = name;
      else delete n.deviceNames[deviceId];
      // update existing devs
      n.devs = (n.devs || []).map((d) =>
        d.id === deviceId ? { ...d, name: name || d.id } : d,
      );
      return n;
    },

    trackCmd(nodeId, cmd) {
      const n = ensure(nodeId);
      if (!n) return null;
      n.cmds.set(cmd.id, {
        id: cmd.id,
        dev: cmd.dev,
        action: cmd.action,
        on: cmd.on,
        sentAtMs: Date.now(),
        state: 'pending',
      });
      while (n.cmds.size > MAX_CMD_LOG) n.cmds.delete(n.cmds.keys().next().value);
      return n.cmds.get(cmd.id);
    },

    applyAck(nodeId, ack) {
      const n = ensure(nodeId);
      if (!n) return null;
      n.lastSeenAt = nowFn();
      const c = n.cmds.get(ack.id);
      if (!c) return null;
      c.state = ack.ok ? 'ok' : 'failed';
      if (ack.err) c.err = ack.err;
      return c;
    },

    setConfig(nodeId, cfg) {
      const n = ensure(nodeId);
      if (!n) return null;
      n.config = cfg;
      return n;
    },

    setClaimHash(nodeId, hash) {
      const n = ensure(nodeId);
      if (!n) return null;
      n.claimHash = hash;
      return n;
    },

    getClaimHash(nodeId) {
      return nodes.get(nodeId)?.claimHash ?? null;
    },

    getConfig(nodeId) {
      return nodes.get(nodeId)?.config ?? null;
    },

    has(nodeId) {
      return nodes.has(nodeId);
    },

    isOnline,

    onlineCount() {
      let c = 0;
      for (const id of nodes.keys()) if (isOnline(id)) c++;
      return c;
    },

    snapshot(nodeId) {
      const n = nodes.get(nodeId);
      if (!n) return null;
      const devs = (n.devs || []).map((d) => ({
        ...d,
        name: n.deviceNames[d.id] || d.name || d.id,
      }));
      return {
        id: n.id,
        name: n.displayName || n.id,
        online: isOnline(nodeId),
        lastSeenAt: n.lastSeenAt,
        fw: n.fw,
        mode: n.mode,
        rssi: n.rssi,
        devs,
        config: n.config,
        cmds: [...n.cmds.values()].map((c) => ({
          id: c.id,
          dev: c.dev,
          action: c.action,
          on: c.on,
          state: cmdState(c),
          err: c.err,
        })),
      };
    },

    list() {
      return [...nodes.keys()].sort().map((id) => this.snapshot(id));
    },
  };
}
