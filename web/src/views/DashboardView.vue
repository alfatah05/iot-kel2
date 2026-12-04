<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
        <div class="who-text">
          <small>{{ greeting }}</small>
          <strong class="home-trigger" role="button" tabindex="0" :aria-expanded="homeOpen" @click="homeOpen = !homeOpen">
            <span>{{ currentHome.name }}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </strong>
        </div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Notifikasi" @click="$router.push('/notifications')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
        </button>
        <button class="icon-btn glass" type="button" aria-label="Refresh" @click="refresh">
          <svg :class="{ 'refresh-spin': refreshing }" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>
        </button>
      </div>
    </header>

    <HomeDropdown v-model="homeId" :open="homeOpen" :homes="homes" @close="homeOpen = false" @select="onHomeSelect" />

    <section class="hero glass">
      <div class="row">
        <span class="label">Status sistem</span>
        <span class="pill" :class="session.health?.mqttConnected ? 'green' : 'red'">
          <i></i>{{ session.health?.mqttConnected ? 'MQTT Live' : 'MQTT Down' }}
        </span>
      </div>
      <div class="row" style="margin-top:14px;align-items:flex-end">
        <div class="big"><b>{{ activeCount }}</b><span>/ {{ totalCount }} nyala</span></div>
      </div>
      <div class="sub">
        {{ nodes.onlineCount }} node online
        <template v-if="session.health?.dbConnected !== undefined">
          · DB {{ session.health.dbConnected ? 'OK' : 'off' }}
        </template>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat"><span>Daya est.</span><b>{{ watts }} <small>W</small></b></div>
        <div class="stat"><span>Node</span><b>{{ nodes.list.length }}</b></div>
        <div class="stat"><span>Arus est.</span><b>{{ amps }} <small>A</small></b></div>
      </div>
    </section>

    <section class="duo">
      <div class="mini glass">
        <span class="label">Online</span>
        <span class="num">{{ nodes.onlineCount }}<small> node</small></span>
        <span class="cap">dari {{ nodes.list.length }} terdaftar</span>
      </div>
      <div class="mini glass">
        <span class="label">Perangkat aktif</span>
        <span class="num">{{ activeCount }}<small> / {{ totalCount }}</small></span>
        <div class="dots">
          <span v-for="(d, i) in deviceDots" :key="i" :class="{ on: d.on, offline: d.offline }"></span>
        </div>
      </div>
    </section>

    <div class="sec"><h2>Perangkat</h2><span>{{ filteredDevices.length }} ditampilkan</span></div>
    <div class="chips" role="tablist">
      <button v-for="c in roomChips" :key="c" type="button" class="chip" :class="{ active: roomFilter === c }" @click="roomFilter = c">{{ c }}</button>
    </div>

    <div v-if="nodes.loading && !devices.length" class="empty">Memuat node…</div>
    <div v-else-if="!devices.length" class="empty">
      Belum ada node. Nyalakan ESP (Serial: MQTT OK) agar muncul di sini.
    </div>
    <div v-else class="grid">
      <article
        v-for="d in filteredDevices"
        :key="d.key"
        class="dev glass"
        :class="{ on: d.on, offline: !d.online }"
        @click="$router.push(`/devices/${d.nodeId}`)"
      >
        <div class="dev-top">
          <div class="dev-ic" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
          </div>
          <div class="switch" @click.stop>
            <button class="track" type="button" role="switch" :aria-checked="d.on" :disabled="!d.online || busyMap[d.key]" @click="onToggle(d)"><i></i></button>
          </div>
        </div>
        <div>
          <h3>{{ d.name }}</h3>
          <p>{{ d.room }} · {{ d.mode || '—' }}</p>
        </div>
        <div class="dev-bot">
          <span class="pill" :class="d.online ? (d.on ? 'green' : 'gray') : 'red'">
            <i></i>{{ d.online ? (d.on ? 'Nyala' : 'Mati') : 'Offline' }}
          </span>
          <b>{{ d.watt }} W</b>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import HomeDropdown from '../components/layout/HomeDropdown.vue';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
const busyMap = ref({});
const roomFilter = ref('Semua');
const homeOpen = ref(false);
const homeId = ref('main');
const refreshing = ref(false);

const homes = computed(() => [
  { id: 'main', name: 'Rumah Utama', sub: `${nodes.onlineCount} online / ${nodes.list.length} node` },
]);
const currentHome = computed(() => homes.value.find(h => h.id === homeId.value) || homes.value[0]);

const hour = new Date().getHours();
const greeting = computed(() => {
  const who = 'Nabil';
  if (hour < 11) return `Selamat pagi, ${who}`;
  if (hour < 15) return `Selamat siang, ${who}`;
  if (hour < 19) return `Selamat sore, ${who}`;
  return `Selamat malam, ${who}`;
});

const devices = computed(() => {
  const out = [];
  for (const n of nodes.list) {
    const devs = n.devs?.length ? n.devs : [{ id: 'lampu', on: false }];
    for (const d of devs) {
      out.push({
        key: `${n.id}:${d.id}`,
        nodeId: n.id,
        devId: d.id || 'lampu',
        name: d.id === 'lampu' ? n.id : `${n.id}/${d.id}`,
        room: n.id,
        on: Boolean(d.on),
        online: Boolean(n.online),
        watt: d.w ?? (d.on ? 12 : 0),
        mode: n.mode,
      });
    }
  }
  return out;
});

const roomChips = computed(() => {
  const rooms = new Set(devices.value.map(d => d.room));
  return ['Semua', ...Array.from(rooms)];
});
const filteredDevices = computed(() =>
  roomFilter.value === 'Semua' ? devices.value : devices.value.filter(d => d.room === roomFilter.value),
);
const activeCount = computed(() => devices.value.filter(d => d.on && d.online).length);
const totalCount = computed(() => devices.value.length);
const deviceDots = computed(() => devices.value.slice(0, 8).map(d => ({ on: d.on && d.online, offline: !d.online })));
const watts = computed(() => devices.value.filter(d => d.on && d.online).reduce((s, d) => s + (Number(d.watt) || 0), 0));
const amps = computed(() => (watts.value / 221).toFixed(2));

function onHomeSelect(h) { homeId.value = h.id; homeOpen.value = false; }
function onDocClick(e) {
  if (!homeOpen.value) return;
  if (e.target.closest?.('.home-dd') || e.target.closest?.('.home-trigger')) return;
  homeOpen.value = false;
}
onMounted(() => document.addEventListener('click', onDocClick));
onUnmounted(() => document.removeEventListener('click', onDocClick));

async function refresh() {
  refreshing.value = true;
  try {
    await session.refreshHealth();
    await nodes.fetchAll();
  } finally {
    setTimeout(() => { refreshing.value = false; }, 400);
  }
}

async function onToggle(d) {
  if (!d.online) return;
  const next = !d.on;
  busyMap.value = { ...busyMap.value, [d.key]: true };
  try {
    await nodes.toggleDevice(d.nodeId, d.devId, next);
  } catch (e) {
    await nodes.fetchAll();
    alert(e.message || 'Gagal kirim perintah');
  } finally {
    busyMap.value = { ...busyMap.value, [d.key]: false };
  }
}
</script>
