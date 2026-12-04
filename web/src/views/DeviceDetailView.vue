<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Kembali" @click="$router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div class="who-text">
          <small>{{ nodeId }}</small>
          <strong>{{ device.name }}</strong>
        </div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Refresh" @click="refresh">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>
        </button>
      </div>
    </header>

    <section class="hero glass" :class="{ on: device.on, offline: !device.online }">
      <div class="row">
        <span class="label">Status</span>
        <span class="pill" :class="device.online ? (device.on ? 'green' : 'gray') : 'red'"><i></i>{{ device.online ? (device.on ? 'Nyala' : 'Mati') : 'Offline' }}</span>
      </div>
      <div class="row" style="margin-top:18px;align-items:center">
        <div class="dev-ic" style="width:56px;height:56px" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
        </div>
        <div class="switch" style="margin-left:auto">
          <button class="track" type="button" role="switch" :aria-checked="device.on" :disabled="!device.online || busy" @click="toggle">
            <i></i>
          </button>
        </div>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat"><span>Daya</span><b>{{ device.watt }} <small>W</small></b></div>
        <div class="stat"><span>Mode</span><b>{{ device.mode }}</b></div>
        <div class="stat"><span>Gerak</span><b>{{ device.motion ? 'Ya' : 'Tidak' }}</b></div>
      </div>
    </section>

    <div class="sec"><h2>Kontrol</h2></div>
    <div class="s-card glass">
      <button class="s-row" type="button" :disabled="!device.online || busy" @click="setOn(true)">
        <span class="s-label">Nyalakan manual</span>
        <span class="s-value">ON</span>
      </button>
      <button class="s-row" type="button" :disabled="!device.online || busy" @click="setOn(false)">
        <span class="s-label">Matikan manual</span>
        <span class="s-value">OFF</span>
      </button>
    </div>

    <div class="sec"><h2>Jadwal (placeholder)</h2></div>
    <div class="s-card glass">
      <div class="s-row">
        <span class="s-label">Mulai</span>
        <span class="s-value">18:00</span>
      </div>
      <div class="s-row">
        <span class="s-label">Selesai</span>
        <span class="s-value">06:00</span>
      </div>
      <div class="s-row">
        <span class="s-label">Tahan setelah gerak</span>
        <span class="s-value">5 menit</span>
      </div>
    </div>

    <div class="sec"><h2>Info node</h2></div>
    <div class="s-card glass">
      <div class="s-row">
        <span class="s-label">Node ID</span>
        <span class="s-value">{{ nodeId }}</span>
      </div>
      <div class="s-row">
        <span class="s-label">Firmware</span>
        <span class="s-value">{{ device.fw }}</span>
      </div>
      <div class="s-row">
        <span class="s-label">MQTT</span>
        <span class="s-value">{{ session.health?.mqttConnected ? 'terhubung' : 'down' }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const route = useRoute();
const session = useSessionStore();
const nodes = useNodesStore();
const busy = ref(false);

const nodeId = computed(() => route.params.nodeId);

const device = computed(() => {
  const n = nodes.list.find(x => x.id === nodeId.value);
  if (n) {
    const d = n.devs?.[0] || { on: false };
    return {
      name: n.id,
      on: Boolean(d.on),
      online: Boolean(n.online),
      watt: d.watt ?? 0,
      mode: n.mode || 'auto',
      motion: Boolean(d.motion),
      fw: n.fw || '1.0.0',
      devId: d.id || 'device',
    };
  }
  return {
    name: 'Lampu Teras',
    on: true,
    online: true,
    watt: 12,
    mode: 'auto',
    motion: false,
    fw: '1.0.0',
    devId: 'lamp',
  };
});

async function refresh() {
  await session.refreshHealth();
  await nodes.fetchAll();
}

async function toggle() {
  await setOn(!device.value.on);
}

async function setOn(on) {
  if (!nodes.list.find(x => x.id === nodeId.value)) return;
  busy.value = true;
  try {
    await nodes.toggleDevice(nodeId.value, device.value.devId, on);
  } catch (e) {
    alert(e.message || 'Gagal');
  } finally {
    busy.value = false;
  }
}
</script>
