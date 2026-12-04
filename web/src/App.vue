<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue';

const TOKEN_KEY = 'iot_api_token';

const health = ref(null);
const nodes = ref([]);
const error = ref(null);
const token = ref(sessionStorage.getItem(TOKEN_KEY) || '');
const tokenDraft = ref(token.value);

let timer = null;

function authHeaders() {
  const t = token.value.trim();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function loadHealth() {
  const r = await fetch('/api/health');
  if (!r.ok) throw new Error(`health ${r.status}`);
  health.value = await r.json();
}

async function loadNodes() {
  if (!token.value.trim()) {
    nodes.value = [];
    return;
  }
  const r = await fetch('/api/nodes', { headers: authHeaders() });
  if (r.status === 401) {
    nodes.value = [];
    error.value = 'Token API salah / belum diisi';
    return;
  }
  if (!r.ok) throw new Error(`nodes ${r.status}`);
  const data = await r.json();
  nodes.value = data.nodes || [];
  error.value = null;
}

async function refresh() {
  try {
    await loadHealth();
    await loadNodes();
  } catch (e) {
    error.value = e.message || String(e);
  }
}

function saveToken() {
  token.value = tokenDraft.value.trim();
  if (token.value) sessionStorage.setItem(TOKEN_KEY, token.value);
  else sessionStorage.removeItem(TOKEN_KEY);
  refresh();
}

watch(token, () => refresh());

onMounted(() => {
  refresh();
  timer = setInterval(refresh, 5000);
});
onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <main class="page">
    <h1>IoT Monitor</h1>
    <p class="muted">Stage 1 — MQTT · REST /api</p>

    <section class="card">
      <label class="label">API token (uji)</label>
      <div class="row-input">
        <input v-model="tokenDraft" type="password" autocomplete="off" placeholder="Bearer API_TOKEN" />
        <button type="button" @click="saveToken">Simpan</button>
      </div>
      <p class="hint">Disimpan di sessionStorage saja, tidak di-bundle.</p>
    </section>

    <section class="card" v-if="health">
      <div class="row"><span>Status</span><strong>{{ health.ok ? 'OK' : '—' }}</strong></div>
      <div class="row"><span>Stage</span><strong>{{ health.stage }}</strong></div>
      <div class="row"><span>Transport</span><strong>{{ health.transport }}</strong></div>
      <div class="row"><span>MQTT</span><strong>{{ health.mqttConnected ? 'connected' : 'down' }}</strong></div>
      <div class="row"><span>Node online</span><strong>{{ health.nodesOnline }}</strong></div>
    </section>

    <section class="card" v-if="nodes.length">
      <div class="label">Nodes</div>
      <div v-for="n in nodes" :key="n.id" class="node">
        <div class="row">
          <strong>{{ n.id }}</strong>
          <span :class="n.online ? 'on' : 'off'">{{ n.online ? 'online' : 'offline' }}</span>
        </div>
        <p class="hint">fw {{ n.fw || '—' }} · mode {{ n.mode || '—' }} · rssi {{ n.rssi ?? '—' }}</p>
      </div>
    </section>

    <section class="card error" v-if="error">
      <p>{{ error }}</p>
      <p class="hint">Backend di 127.0.0.1:3001 · Nginx proxy /api</p>
    </section>
  </main>
</template>
