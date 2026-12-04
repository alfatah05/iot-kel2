<template>
  <div class="view">
    <div class="login-wrap">
      <div class="login-brand">
        <div class="logo">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>
        </div>
        <h1>IoT Monitor</h1>
        <p>Pantau &amp; kendalikan rumah pintar</p>
      </div>
      <div class="field">
        <label for="token">API token</label>
        <div class="field-box glass">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
          <input id="token" v-model="draft" type="password" placeholder="Bearer token dari .env" autocomplete="off" @keyup.enter="submit" />
        </div>
      </div>
      <p v-if="error" class="pill red" style="margin:0">{{ error }}</p>
      <button class="btn-primary" type="button" :disabled="busy || !draft.trim()" @click="submit">
        {{ busy ? 'Memeriksa…' : 'Masuk' }}
      </button>
      <p style="text-align:center;font-size:12px;color:var(--color-fg-muted);margin:0">
        Stage 1 · token disimpan di sessionStorage
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from '../api/client.js';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
const router = useRouter();
const route = useRoute();

const draft = ref(session.token || '');
const error = ref('');
const busy = ref(false);

async function submit() {
  error.value = '';
  busy.value = true;
  session.login(draft.value);
  try {
    await api.nodes();
    await nodes.fetchAll();
    router.replace(route.query.redirect || '/');
  } catch (e) {
    session.logout();
    error.value = e.status === 401 ? 'Token salah' : (e.message || 'Gagal');
  } finally {
    busy.value = false;
  }
}
</script>
