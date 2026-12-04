<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
        <div class="who-text">
          <small>{{ greeting }}</small>
          <strong class="home-trigger" role="button" tabindex="0" :aria-expanded="homeOpen" aria-haspopup="listbox" @click="homeOpen = !homeOpen" @keydown.enter.prevent="homeOpen = !homeOpen">
            <span>{{ currentHome.name }}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </strong>
        </div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Notifikasi" @click="$router.push('/notifications')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
          <span v-if="notifDot" class="dot"></span>
        </button>
        <button class="icon-btn glass" type="button" aria-label="Refresh" @click="refresh">
          <svg :class="{ 'refresh-spin': refreshing }" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>
        </button>
      </div>
    </header>

    <HomeDropdown v-model="homeId" :open="homeOpen" :homes="homes" @close="homeOpen = false" @select="onHomeSelect" />

    <!-- Hero: desain sama — Penggunaan hari ini + kWh -->
    <section class="hero glass" aria-label="Penggunaan listrik hari ini">
      <div class="row">
        <span class="label">Penggunaan hari ini</span>
        <span class="pill" :class="session.health?.mqttConnected ? 'green' : 'red'">
          <i></i>{{ session.health?.mqttConnected ? 'Live' : 'Down' }}
        </span>
      </div>
      <div class="row" style="margin-top:14px;align-items:flex-end">
        <div class="big"><b>{{ todayKwhLabel }}</b><span>kWh</span></div>
      </div>
      <div class="sub">{{ todaySub }}</div>
      <div class="bars" aria-hidden="true">
        <div
          v-for="(h, i) in hourBars"
          :key="i"
          :class="{ now: i === currentHour, future: i > currentHour }"
          :style="{ height: h + '%' }"
        ></div>
      </div>
      <div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat"><span>Daya</span><b>{{ watts }} <small>W</small></b></div>
        <div class="stat"><span>Tegangan</span><b>221 <small>V</small></b></div>
        <div class="stat"><span>Arus</span><b>{{ amps }} <small>A</small></b></div>
      </div>
    </section>

    <section class="duo">
      <div class="mini glass">
        <span class="label">Bulan ini</span>
        <span class="num">{{ monthKwhLabel }}<small> kWh</small></span>
        <div class="progress"><div :style="{ width: monthPct + '%' }"></div></div>
        <span class="cap">{{ monthPct }}% dari target {{ monthTarget }} kWh</span>
      </div>
      <div class="mini glass">
        <span class="label">Perangkat aktif</span>
        <span class="num">{{ activeCount }}<small> / {{ totalCount }}</small></span>
        <div class="dots">
          <span v-for="(d, i) in deviceDots" :key="i" :class="{ on: d.on, offline: d.offline }"></span>
        </div>
        <span class="cap">{{ offlineCount }} perangkat offline</span>
      </div>
    </section>

    <section class="insight glass" role="button" tabindex="0" @click="$router.push('/settings')">
      <div class="ic">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFD38A" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
      </div>
      <div class="tx">
        <b>{{ insightTitle }}</b>
        <span>{{ insightSub }}</span>
      </div>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
    </section>

    <div class="sec"><h2>Perangkat</h2><span>{{ filteredDevices.length }} ditampilkan</span></div>
    <div class="chips" role="tablist" aria-label="Filter perangkat">
      <button v-for="c in roomChips" :key="c" type="button" class="chip" :class="{ active: roomFilter === c }" @click="roomFilter = c">{{ c }}</button>
    </div>

    <div v-if="nodes.loading && !devices.length" class="empty">Memuat node…</div>
    <div v-else-if="!devices.length" class="empty">Belum ada node online. Nyalakan ESP agar muncul di sini.</div>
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
            <button
              class="track"
              type="button"
              role="switch"
              :aria-checked="d.on"
              :disabled="!d.online || busyMap[d.key]"
              @click="onToggle(d)"
            ><i></i></button>
          </div>
        </div>
        <div>
          <h3>{{ d.name }}</h3>
          <p>{{ d.room }}</p>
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
import { api } from '../api/client.js';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
const busyMap = ref({});
const roomFilter = ref('Semua');
const homeOpen = ref(false);
const homeId = ref('main');
const refreshing = ref(false);
const usageDay = ref(null);
const usageMonth = ref(null);
const notifDot = ref(false);

const monthTarget = 300;
const currentHour = new Date().getHours();

// Fallback bar shape (desain) sampai data DB masuk
const defaultBars = [12, 18, 15, 10, 8, 9, 14, 28, 42, 55, 60, 58, 52, 48, 50, 54, 62, 70, 68, 55, 40, 30, 22, 16];

const homes = computed(() => [
  {
    id: 'main',
    name: 'Rumah Utama',
    sub: `${nodes.onlineCount} online · ${nodes.list.length} node`,
  },
]);
const currentHome = computed(() => homes.value.find((h) => h.id === homeId.value) || homes.value[0]);

const hour = new Date().getHours();
const greeting = computed(() => {
  const who = 'Nabil';
  if (hour < 11) return `Selamat pagi, ${who}`;
  if (hour < 15) return `Selamat siang, ${who}`;
  if (hour < 19) return `Selamat sore, ${who}`;
  return `Selamat malam, ${who}`;
});

const hourBars = computed(() => {
  const bars = usageDay.value?.bars;
  if (Array.isArray(bars) && bars.length >= 12) {
    // pad / trim to 24
    const out = bars.slice(0, 24);
    while (out.length < 24) out.push(0);
    return out.map((h) => Math.max(4, Number(h) || 0));
  }
  return defaultBars;
});

const todayKwh = computed(() => Number(usageDay.value?.totalKwh) || 0);
const todayKwhLabel = computed(() => {
  if (usageDay.value?.totalKwhLabel) return usageDay.value.totalKwhLabel;
  return todayKwh.value.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
});
const todaySub = computed(() => {
  if (usageDay.value?.totalCost && usageDay.value.source === 'db') {
    return `Est. ${usageDay.value.totalCost}`;
  }
  if (usageDay.value?.source === 'memory' || !usageDay.value) {
    return session.health?.dbConnected
      ? 'Menunggu data telemetri…'
      : 'DB belum terhubung · angka akan terisi otomatis';
  }
  return usageDay.value.totalCost || 'Est. —';
});

const monthKwh = computed(() => Number(usageMonth.value?.totalKwh) || 0);
const monthKwhLabel = computed(() => {
  if (usageMonth.value?.totalKwhLabel) return usageMonth.value.totalKwhLabel;
  return Math.round(monthKwh.value).toLocaleString('id-ID');
});
const monthPct = computed(() => Math.min(100, Math.round((monthKwh.value / monthTarget) * 100)));

const devices = computed(() => {
  const out = [];
  for (const n of nodes.list) {
    const devs = n.devs?.length ? n.devs : [{ id: 'lampu', on: false }];
    for (const d of devs) {
      out.push({
        key: `${n.id}:${d.id}`,
        nodeId: n.id,
        devId: d.id || 'lampu',
        name: prettyName(n.id, d.id),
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

function prettyName(nodeId, devId) {
  if (devId === 'lampu') return nodeId;
  return `${nodeId} / ${devId}`;
}

const roomChips = computed(() => {
  const rooms = new Set(devices.value.map((d) => d.room));
  return ['Semua', ...Array.from(rooms)];
});
const filteredDevices = computed(() =>
  roomFilter.value === 'Semua'
    ? devices.value
    : devices.value.filter((d) => d.room === roomFilter.value),
);
const activeCount = computed(() => devices.value.filter((d) => d.on && d.online).length);
const offlineCount = computed(() => devices.value.filter((d) => !d.online).length);
const totalCount = computed(() => devices.value.length);
const deviceDots = computed(() =>
  devices.value.slice(0, 8).map((d) => ({ on: d.on && d.online, offline: !d.online })),
);
const watts = computed(() =>
  devices.value.filter((d) => d.on && d.online).reduce((s, d) => s + (Number(d.watt) || 0), 0),
);
const amps = computed(() => (watts.value / 221).toFixed(2));

const insightTitle = computed(() => {
  const on = devices.value.find((d) => d.on && d.online);
  if (on) return `${on.name} sedang nyala`;
  return 'Belum ada perangkat aktif';
});
const insightSub = computed(() => 'Atur jadwal otomatis agar lebih hemat');

function onHomeSelect(h) {
  homeId.value = h.id;
  homeOpen.value = false;
}
function onDocClick(e) {
  if (!homeOpen.value) return;
  if (e.target.closest?.('.home-dd') || e.target.closest?.('.home-trigger')) return;
  homeOpen.value = false;
}

async function loadUsage() {
  try {
    usageDay.value = await api.usage('day');
  } catch {
    usageDay.value = null;
  }
  try {
    usageMonth.value = await api.usage('month');
  } catch {
    usageMonth.value = null;
  }
}

async function refresh() {
  refreshing.value = true;
  try {
    await session.refreshHealth();
    await Promise.all([nodes.fetchAll(), loadUsage()]);
  } finally {
    setTimeout(() => {
      refreshing.value = false;
    }, 400);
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

onMounted(() => {
  document.addEventListener('click', onDocClick);
  loadUsage();
});
onUnmounted(() => document.removeEventListener('click', onDocClick));
</script>
