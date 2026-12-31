import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { api } from '../api/client.js';

export const useNodesStore = defineStore('nodes', () => {
  const list = ref([]);
  const loading = ref(false);
  const error = ref(null);
  const lastFetch = ref(0);

  const onlineCount = computed(() => list.value.filter((n) => n.online).length);

  async function fetchAll() {
    loading.value = true;
    error.value = null;
    try {
      const data = await api.nodes();
      const incoming = data.nodes || [];
      // Keep previous config if API omits it (e.g. brief race after restart)
      const prevById = new Map(list.value.map((n) => [n.id, n]));
      list.value = incoming.map((n) => {
        const prev = prevById.get(n.id);
        if ((!n.config || !Object.keys(n.config).length) && prev?.config) {
          return { ...n, config: prev.config };
        }
        return n;
      });
      lastFetch.value = Date.now();
    } catch (e) {
      error.value = e.message;
      if (e.status === 401) list.value = [];
    } finally {
      loading.value = false;
    }
  }

  function byId(id) {
    return list.value.find((n) => n.id === id) || null;
  }

  function setLocalOn(nodeId, devId, on) {
    const n = list.value.find((x) => x.id === nodeId);
    if (!n) return;
    const devs = Array.isArray(n.devs) ? [...n.devs] : [];
    const i = devs.findIndex((d) => d.id === devId);
    if (i >= 0) {
      devs[i] = { ...devs[i], on: Boolean(on), w: on ? (devs[i].w || 12) : 0 };
    } else {
      devs.push({ id: devId, on: Boolean(on), w: on ? 12 : 0 });
    }
    n.devs = devs;
    n.mode = 'manual';
  }

  async function sendCmd(nodeId, body) {
    const res = await api.cmd(nodeId, body);
    setTimeout(() => fetchAll(), 1200);
    return res;
  }

  async function toggleDevice(nodeId, devId, on) {
    setLocalOn(nodeId, devId, on);
    return sendCmd(nodeId, { dev: devId || 'lampu', action: 'set', on: Boolean(on) });
  }

  async function saveConfig(nodeId, body) {
    const res = await api.config(nodeId, body);
    const n = list.value.find((x) => x.id === nodeId);
    if (n) {
      n.config = res?.config ? { ...res.config } : { ...(n.config || {}), ...body };
    }
    // small delay then refresh; fetchAll preserves config if API briefly omits it
    setTimeout(() => fetchAll(), 600);
    return res;
  }

  async function renameNode(nodeId, name) {
    const res = await api.renameNode(nodeId, name);
    const n = list.value.find((x) => x.id === nodeId);
    if (n) n.name = name;
    return res;
  }

  async function renameDevice(nodeId, devId, name) {
    const res = await api.renameDevice(nodeId, devId, name);
    const n = list.value.find((x) => x.id === nodeId);
    if (n && Array.isArray(n.devs)) {
      const d = n.devs.find((x) => x.id === devId);
      if (d) d.name = name;
    }
    return res;
  }

  return {
    list,
    loading,
    error,
    lastFetch,
    onlineCount,
    fetchAll,
    byId,
    sendCmd,
    toggleDevice,
    setLocalOn,
    saveConfig,
    renameNode,
    renameDevice,
  };
});
