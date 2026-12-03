<script setup>
import { onMounted, ref } from 'vue';

const health = ref(null);
const error = ref(null);

onMounted(async () => {
  try {
    const r = await fetch('/api/health');
    health.value = await r.json();
  } catch (e) {
    error.value = e.message || String(e);
  }
});
</script>

<template>
  <main class="page">
    <h1>IoT Monitor</h1>
    <p class="muted">Stage 0 — kerangka server &amp; deploy</p>

    <section class="card" v-if="health">
      <div class="row"><span>Status</span><strong>{{ health.ok ? 'OK' : '—' }}</strong></div>
      <div class="row"><span>Stage</span><strong>{{ health.stage }}</strong></div>
      <div class="row"><span>Node online</span><strong>{{ health.nodesOnline }}</strong></div>
    </section>

    <section class="card error" v-else-if="error">
      <p>Tidak bisa menghubungi API: {{ error }}</p>
      <p class="muted">Jalankan server di :3000 atau akses lewat Caddy.</p>
    </section>

    <section class="card" v-else>
      <p class="muted">Memuat /api/health…</p>
    </section>
  </main>
</template>
