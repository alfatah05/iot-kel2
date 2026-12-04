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
      list.value = data.nodes || [];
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

  async function sendCmd(nodeId, body) {
    const res = await api.cmd(nodeId, body);
    setTimeout(() => fetchAll(), 800);
    return res;
  }

  async function toggleDevice(nodeId, devId, on) {
    return sendCmd(nodeId, { dev: devId, action: 'set', on: Boolean(on) });
  }

  return { list, loading, error, lastFetch, onlineCount, fetchAll, byId, sendCmd, toggleDevice };
});
