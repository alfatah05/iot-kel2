import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { getToken, setToken, api } from '../api/client.js';

export const useSessionStore = defineStore('session', () => {
  const token = ref(getToken());
  const health = ref(null);
  const bootError = ref(null);

  const isAuthed = computed(() => Boolean(token.value));

  function login(t) {
    setToken(t);
    token.value = getToken();
  }

  function logout() {
    setToken('');
    token.value = '';
  }

  async function refreshHealth() {
    try {
      health.value = await api.health();
      bootError.value = null;
    } catch (e) {
      bootError.value = e.message;
      health.value = null;
    }
  }

  return { token, health, bootError, isAuthed, login, logout, refreshHealth };
});
