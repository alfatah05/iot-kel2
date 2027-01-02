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
      </div>
    </header>

    <HomeDropdown v-model="homeId" :open="homeOpen" :homes="homes" @close="homeOpen = false" @select="onHomeSelect" />

    <section class="hero glass" aria-label="Penggunaan listrik hari ini">
      <div class="row">
        <span class="label">{{ hourDetail ? `Penggunaan jam ${hourDetail.slot.label}` : 'Penggunaan hari ini' }}</span>
        <button v-if="selectedHour !== null" type="button" class="pill gray" @click="pickHour(null)">
          {{ hourDetail?.slot.label || 'Memuat…' }} ✕
        </button>
        <span v-else class="pill" :class="session.health?.mqttConnected ? 'green' : 'red'">
          <i></i>{{ session.health?.mqttConnected ? 'Live' : 'Down' }}
        </span>
      </div>
      <div class="row" style="margin-top:14px;align-items:flex-end">
        <div class="big"><b>{{ todayWhLabel }}</b><span>Wh</span></div>
      </div>
      <div class="sub">atau {{ fmtKwh(shownKwh) }} kWh</div>
      <UsageBars :bars="hourBars" :now-idx="currentHour" :selected="selectedHour" @pick="pickHour" />
      <div class="axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat"><span>Daya</span><b>{{ watts }} <small>W</small></b></div>
        <div class="stat"><span>Tegangan</span><b>{{ volts }} <small>V</small></b></div>
        <div class="stat"><span>Arus</span><b>{{ amps }} <small>A</small></b></div>
      </div>
    </section>

    <section class="duo">
      <div class="mini glass">
        <span class="label">Bulan ini</span>
        <span class="num">{{ monthKwhLabel }}<small> kWh</small></span>
        <div class="progress"><div :style="{ width: monthPct + '%' }"></div></div>
      </div>
      <div class="mini glass">
        <span class="label">Perangkat aktif</span>
        <span class="num">{{ activeCount }}<small> / {{ totalCount }}</small></span>
        <div class="dots">
          <span v-for="(d, i) in deviceDots" :key="i" :class="{ on: d.on, offline: d.offline }"></span>
        </div>
      </div>
    </section>

    <div v-if="alerts.length" class="alerts" aria-label="Peringatan">
      <section
        v-for="a in alerts"
        :key="a.id"
        class="insight glass"
        :class="a.level"
        role="button"
        tabindex="0"
        @click="$router.push(a.to)"
        @keydown.enter.prevent="$router.push(a.to)"
      >
        <div class="ic" aria-hidden="true">!</div>
        <div class="tx">
          <b>{{ a.title }}</b>
          <span>{{ a.sub }}</span>
        </div>
      </section>
    </div>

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
          <div class="switch" :class="{ on: d.on }" @click.stop>
            <button
              class="track"
              type="button"
              role="switch"
              :class="{ on: d.on }"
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
import { useRouter } from 'vue-router';
import UsageBars from '../components/charts/UsageBars.vue';
import HomeDropdown from '../components/layout/HomeDropdown.vue';
import { api } from '../api/client.js';
import { fmtWh } from '../utils/energi.js';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const router = useRouter();
const session = useSessionStore();
const nodes = useNodesStore();
const busyMap = ref({});
const roomFilter = ref('Semua');
const homeOpen = ref(false);
const homeId = ref('main');
const usageDay = ref(null);
const usageMonth = ref(null);
const notifDot = ref(false);
const usageAlerts = ref([]);

const monthTarget = computed(() => Number(session.settings?.monthlyTargetKwh) || 300);
const currentHour = ref(new Date().getHours());
let refreshTimer = null;
const defaultBars = Array(24).fill(4);

function fmtKwh(n) {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  const digits = abs > 0 && abs < 0.01 ? 4 : abs < 1 ? 3 : 2;
  return v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const homes = computed(() => [
  { id: 'main', name: 'Rumah Utama', sub: `${nodes.onlineCount} online · ${nodes.list.length} node` },
]);
const currentHome = computed(() => homes.value.find((h) => h.id === homeId.value) || homes.value[0]);

const hour = new Date().getHours();
const greeting = computed(() => {
  const who = session.user?.displayName || 'Pengguna';
  if (hour < 11) return `Selamat pagi, ${who}`;
  if (hour < 15) return `Selamat siang, ${who}`;
  if (hour < 19) return `Selamat sore, ${who}`;
  return `Selamat malam, ${who}`;
});

const hourBars = computed(() => {
  const bars = usageDay.value?.bars;
  if (Array.isArray(bars) && bars.length >= 12) {
    const out = bars.slice(0, 24);
    while (out.length < 24) out.push(0);
    return out.map((h) => Math.max(4, Number(h) || 0));
  }
  return defaultBars;
});

const todayKwh = computed(() => Number(usageDay.value?.totalKwh) || 0);
const shownKwh = computed(() => (hourDetail.value ? Number(hourDetail.value.totalKwh) || 0 : todayKwh.value));
const todayWhLabel = computed(() => fmtWh(shownKwh.value));

const selectedHour = ref(null);
const hourData = ref(null);
// hanya dipakai kalau balasannya cocok dengan bar yang sedang dipilih
const hourDetail = computed(() =>
  selectedHour.value !== null && hourData.value?.slot?.index === selectedHour.value ? hourData.value : null,
);
async function loadHour() {
  if (selectedHour.value === null) return;
  try {
    hourData.value = await api.usage('day', selectedHour.value);
  } catch {
    hourData.value = null;
  }
}
function pickHour(i) {
  selectedHour.value = i;
  loadHour();
}

const monthKwh = computed(() => Number(usageMonth.value?.totalKwh) || 0);
const monthKwhLabel = computed(() => {
  if (usageMonth.value?.totalKwhLabel) return usageMonth.value.totalKwhLabel;
  return fmtKwh(monthKwh.value);
});
const monthPct = computed(() => Math.min(100, Math.round((monthKwh.value / monthTarget.value) * 100)));

const devices = computed(() => {
  const out = [];
  for (const n of nodes.list) {
    const devs = n.devs?.length ? n.devs : [{ id: 'lampu', on: false }];
    const nodeName = n.name || n.id;
    for (const d of devs) {
      const alias = d.name && d.name !== d.id ? d.name : null;
      out.push({
        key: `${n.id}:${d.id}`,
        nodeId: n.id,
        devId: d.id || 'lampu',
        name: alias || (d.id === 'lampu' ? nodeName : `${nodeName} / ${d.id}`),
        room: nodeName,
        on: Boolean(d.on),
        online: Boolean(n.online),
        watt: d.w ?? (d.on ? 12 : 0),
      });
    }
  }
  return out;
});

const roomChips = computed(() => {
  const rooms = new Set(devices.value.map((d) => d.room));
  return ['Semua', ...Array.from(rooms)];
});
const filteredDevices = computed(() =>
  roomFilter.value === 'Semua' ? devices.value : devices.value.filter((d) => d.room === roomFilter.value),
);
const activeCount = computed(() => devices.value.filter((d) => d.on && d.online).length);
const totalCount = computed(() => devices.value.length);
const deviceDots = computed(() => devices.value.slice(0, 8).map((d) => ({ on: d.on && d.online, offline: !d.online })));
const watts = computed(() => devices.value.filter((d) => d.on && d.online).reduce((s, d) => s + (Number(d.watt) || 0), 0));
// tegangan dari Pengaturan, arus = daya / tegangan (perkiraan, bukan sensor)
const volts = computed(() => Number(session.settings?.voltage) || 220);
const amps = computed(() =>
  (watts.value / volts.value).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
);

const alerts = computed(() => {
  const out = [];
  if (session.health && !session.health.mqttConnected) {
    out.push({ id: 'mqtt', level: 'error', title: 'Broker MQTT terputus', sub: 'Perintah tidak bisa dikirim', to: '/activity' });
  }
  if (session.health && !session.health.dbConnected) {
    out.push({ id: 'db', level: 'error', title: 'Database terputus', sub: 'Pemakaian tidak tercatat', to: '/usage' });
  }
  for (const n of nodes.list.filter((x) => !x.online)) {
    out.push({ id: `off-${n.id}`, level: 'error', title: `${n.name || n.id} offline`, sub: 'Cek daya dan WiFi ESP', to: `/devices/${n.id}` });
  }
  return [...out, ...usageAlerts.value];
});

async function loadNotif() {
  try {
    const data = await api.notifications();
    usageAlerts.value = data.alerts || [];
    const seen = Number(localStorage.getItem('iot_notif_seen') || 0);
    notifDot.value = (data.items || []).some((i) => i.ts > seen);
  } catch {
    usageAlerts.value = [];
  }
}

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
    usageMonth.value = await api.usage('thismonth');
  } catch {
    usageMonth.value = null;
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
  loadNotif();
  session.refreshSettings();
  refreshTimer = setInterval(() => {
    currentHour.value = new Date().getHours();
    loadUsage();
    loadHour();
    loadNotif();
  }, 15_000);
});
onUnmounted(() => {
  document.removeEventListener('click', onDocClick);
  clearInterval(refreshTimer);
});
</script>
