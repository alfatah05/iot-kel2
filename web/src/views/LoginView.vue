<template>
  <div class="page" style="padding-top:48px">
    <h1 style="margin:0 0 8px;font-size:28px;letter-spacing:-0.03em">IoT Monitor</h1>
    <p class="muted" style="margin:0 0 28px">Masuk dengan API token server (Stage 1).</p>

    <label class="muted" style="font-size:12px">API token</label>
    <input v-model="draft" class="field" style="margin-top:8px" type="password" autocomplete="off" placeholder="Bearer token dari .env" @keyup.enter="submit" />

    <p v-if="error" class="pill err" style="margin-top:12px">{{ error }}</p>

    <button class="btn-primary" style="margin-top:20px" :disabled="busy || !draft.trim()" @click="submit">
      {{ busy ? 'Memeriksa…' : 'Lanjut' }}
    </button>

    <p class="muted" style="margin-top:16px;font-size:12px;line-height:1.5">
      Token disimpan di sessionStorage browser ini saja. Health:
      <strong>{{ session.health?.transport || '—' }}</strong>
      · MQTT {{ session.health?.mqttConnected ? 'ok' : 'down' }}
    </p>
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
