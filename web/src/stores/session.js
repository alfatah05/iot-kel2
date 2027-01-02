import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { getToken, setToken, getStoredUser, setStoredUser, api } from '../api/client.js';
import { unregisterPush } from '../native/push.js';

export const useSessionStore = defineStore('session', () => {
  const token = ref(getToken());
  const user = ref(getStoredUser());
  const health = ref(null);
  const bootError = ref(null);
  const settings = ref(null);

  const isAuthed = computed(() => Boolean(token.value));

  function applySession(t, u) {
    setToken(t);
    setStoredUser(u);
    token.value = getToken();
    user.value = u;
  }

  async function logout() {
    await unregisterPush().catch(() => {});
    setToken('');
    setStoredUser(null);
    token.value = '';
    user.value = null;
    settings.value = null;
  }

  async function loginWithPassword(email, password) {
    const data = await api.login(email, password);
    applySession(data.token, data.user);
    return data.user;
  }

  async function registerFirstUser(email, password, displayName) {
    const data = await api.register(email, password, displayName);
    applySession(data.token, data.user);
    return data.user;
  }

  async function refreshMe() {
    if (!token.value) return null;
    try {
      const data = await api.me();
      if (data.token) applySession(data.token, data.user);
      else {
        user.value = data.user;
        setStoredUser(data.user);
      }
      return data.user;
    } catch (e) {
      if (e.status === 401) logout();
      throw e;
    }
  }

  async function refreshSettings() {
    try {
      const data = await api.settings();
      settings.value = data.settings;
      return data.settings;
    } catch {
      settings.value = null;
      return null;
    }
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

  return {
    token,
    user,
    health,
    bootError,
    settings,
    isAuthed,
    loginWithPassword,
    registerFirstUser,
    logout,
    refreshMe,
    refreshSettings,
    refreshHealth,
  };
});
