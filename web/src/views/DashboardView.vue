<template>
  <div class="page">
    <PageHeader
      :title="greeting"
      :subtitle="homeLabel"
      show-user
      @refresh="refresh"
    />

    <section class="hero">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div class="label">Status sistem</div>
        <span class="pill" :class="session.health?.mqttConnected ? 'live' : 'err'">
          {{ session.health?.mqttConnected ? 'MQTT live' : 'MQTT down' }}
        </span>
      </div>
      <div class="value">{{ nodes.onlineCount }}</div>
      <div class="soft" style="font-size:13px">node online · transport {{ session.health?.transport || '—' }}</div>
      <div class="stats">
        <div class="stat"><div class="k">Nodes</div><div class="v">{{ nodes.list.length }}</div></div>
        <div class="stat"><div class="k">Stage</div><div class="v">{{ session.health?.stage ?? '—' }}</div></div>
        <div class="stat"><div class="k">Poll</div><div class="v">5s</div></div>
      </div>
    </section>

    <div class="section-title">
      <span>Perangkat</span>
      <span class="muted" style="font-size:12px">{{ nodes.loading ? 'memuat…' : '' }}</span>
    </div>

    <p v-if="nodes.error" class="pill err">{{ nodes.error }}</p>

    <div v-if="deviceCards.length" class="device-grid">
      <div v-for="d in deviceCards" :key="d.key" class="device-card">
        <div class="top">
          <div>
            <div class="name">{{ d.name }}</div>
            <div class="room">{{ d.nodeId }} · {{ d.online ? 'online' : 'offline' }}</div>
          </div>
          <ToggleSwitch
            :model-value="d.on"
            :disabled="!d.online || d.busy"
            @update:model-value="(v) => onToggle(d, v)"
          />
        </div>
        <div class="watt">{{ d.mode || '—' }} · {{ d.motion ? 'gerak' : 'idle' }}</div>
      </div>
    </div>
    <div v-else class="glass empty">Belum ada node. Nyalakan ESP atau publish telemetri uji.</div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import PageHeader from '../components/layout/PageHeader.vue';
import ToggleSwitch from '../components/ui/ToggleSwitch.vue';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
const busyMap = ref({});

const hour = new Date().getHours();
const greeting = computed(() => {
  const who = 'Nabil';
  if (hour < 11) return `Selamat pagi, ${who}`;
  if (hour < 15) return `Selamat siang, ${who}`;
  if (hour < 19) return `Selamat sore, ${who}`;
  return `Selamat malam, ${who}`;
});
const homeLabel = 'Rumah utama';

const deviceCards = computed(() => {
  const out = [];
  for (const n of nodes.list) {
    const devs = n.devs?.length ? n.devs : [{ id: 'device', on: false }];
    for (const d of devs) {
      out.push({
        key: `${n.id}:${d.id}`,
        nodeId: n.id,
        devId: d.id,
        name: d.id,
        on: Boolean(d.on),
        online: n.online,
        mode: n.mode,
        motion: Boolean(d.motion),
        busy: Boolean(busyMap.value[`${n.id}:${d.id}`]),
      });
    }
  }
  return out;
});

async function refresh() {
  await session.refreshHealth();
  await nodes.fetchAll();
}

async function onToggle(d, on) {
  const k = d.key;
  busyMap.value = { ...busyMap.value, [k]: true };
  try {
    await nodes.toggleDevice(d.nodeId, d.devId, on);
  } catch (e) {
    alert(e.message || 'Gagal kirim perintah');
  } finally {
    busyMap.value = { ...busyMap.value, [k]: false };
  }
}
</script>
