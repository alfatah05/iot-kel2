<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Kembali" @click="$router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div class="who-text"><small>{{ nodeId }}</small><strong>Node</strong></div>
      </div>
    </header>

    <section class="hero glass" :class="{ offline: !node?.online }">
      <div class="row" style="align-items:center;gap:12px">
        <div class="dev-ic" style="width:56px;height:56px;flex-shrink:0" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="14" height="10" rx="2"/><path d="M9 17v2"/><path d="M15 17v2"/><path d="M9 12h6"/></svg>
        </div>
        <div style="flex:1;min-width:0">
          <strong style="display:block;font-size:18px;font-weight:700;letter-spacing:-0.02em;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ node?.name || nodeId }}</strong>
          <span style="display:block;margin-top:2px;font-size:12px;color:var(--color-fg-muted)">{{ node?.online ? 'Online' : 'Offline' }}{{ node?.fw ? ` · fw ${node.fw}` : '' }}</span>
        </div>
        <span class="pill" :class="node?.online ? 'green' : 'red'"><i></i>{{ node?.online ? 'Online' : 'Offline' }}</span>
      </div>
    </section>

    <div class="sec"><h2>Info</h2></div>
    <div class="s-card glass">
      <div class="s-row">
        <span class="s-label">Node ID</span>
        <span class="s-value">{{ nodeId }}</span>
      </div>
      <div class="s-row">
        <span class="s-label">Firmware</span>
        <span class="s-value">{{ node?.fw || '—' }}</span>
      </div>
      <div class="s-row">
        <span class="s-label">Perangkat</span>
        <span class="s-value">{{ node?.devs?.length || 0 }}</span>
      </div>
    </div>

    <div class="sec"><h2>Aksi</h2></div>
    <div class="s-card glass">
      <button class="s-row danger" type="button" :disabled="busy" @click="confirmUnclaim">
        <span class="s-label">Putus node</span>
        <span class="s-value">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--status-error)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
        </span>
      </button>
    </div>
    <p style="margin:8px 16px 0;font-size:12px;color:var(--color-fg-muted)">Node akan hilang dari akun kamu dan bisa di-claim orang lain.</p>

    <p v-if="msg" style="text-align:center;font-size:13px;color:var(--color-fg-muted);margin-top:12px">{{ msg }}</p>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useNodesStore } from '../stores/nodes.js';
import { api } from '../api/client.js';

const route = useRoute();
const router = useRouter();
const nodes = useNodesStore();

const nodeId = computed(() => String(route.params.nodeId || ''));
const node = computed(() => nodes.list.find((n) => n.id === nodeId.value));
const busy = ref(false);
const msg = ref('');

onMounted(() => { nodes.fetchAll(); });

async function confirmUnclaim() {
  if (!confirm(`Putus node ${nodeId.value} dari akun kamu?`)) return;
  busy.value = true;
  msg.value = '';
  try {
    await api.unclaimNode(nodeId.value);
    await nodes.fetchAll();
    router.replace('/settings');
  } catch (e) {
    msg.value = e.message || 'Gagal putus';
  } finally {
    busy.value = false;
  }
}
</script>
