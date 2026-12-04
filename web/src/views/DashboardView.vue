<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
        <div class="who-text">
          <small>{{ greeting }}</small>
          <strong class="home-trigger" role="button" tabindex="0">
            <span>{{ homeName }}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </strong>
        </div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Notifikasi" @click="$router.push('/notifications')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
          <span class="dot"></span>
        </button>
        <button class="icon-btn glass" type="button" aria-label="Refresh" @click="refresh">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>
        </button>
      </div>
    </header>

    <section class="hero glass" aria-label="Penggunaan listrik hari ini">
      <div class="row">
        <span class="label">Penggunaan hari ini</span>
        <span class="pill" :class="session.health?.mqttConnected ? 'green' : 'red'"><i></i>{{ session.health?.mqttConnected ? 'Live' : 'Down' }}</span>
      </div>
      <div class="row" style="margin-top:14px;align-items:flex-end">
        <div class="big"><b>8,4</b><span>kWh</span></div>
      </div>
      <div class="sub">Lebih hemat dari kemarin · Est. Rp 12.136</div>
      <div class="bars" aria-hidden="true">
        <div v-for="(h, i) in hourBars" :key="i" :class="{ now: i === currentHour, future: i > currentHour }" :style="{ height: h + '%' }"></div>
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
        <span class="num">214<small> kWh</small></span>
        <div class="progress"><div style="width:71%"></div></div>
        <span class="cap">71% dari target 300 kWh</span>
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

    <section class="insight glass">
      <div class="ic">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFD38A" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
      </div>
      <div class="tx"><b>Lampu Teras menyala 6 jam</b><span>Atur jadwal otomatis agar lebih hemat</span></div>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
    </section>

    <div class="sec"><h2>Perangkat</h2><span>{{ filteredDevices.length }} ditampilkan</span></div>
    <div class="chips" role="tablist" aria-label="Filter perangkat">
      <button v-for="c in roomChips" :key="c" type="button" class="chip" :class="{ active: roomFilter === c }" @click="roomFilter = c">{{ c }}</button>
    </div>
    <div class="grid">
      <article
        v-for="d in filteredDevices"
        :key="d.key"
        class="dev glass"
        :class="{ on: d.on, offline: !d.online, warn: d.warn }"
        @click="$router.push(`/devices/${d.nodeId}`)"
      >
        <div class="dev-top">
          <div class="dev-ic" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
          </div>
          <div class="switch" @click.stop>
            <button class="track" type="button" role="switch" :aria-checked="d.on" :disabled="!d.online || d.busy" @click="onToggle(d)">
              <i></i>
            </button>
          </div>
        </div>
        <div>
          <h3>{{ d.name }}</h3>
          <p>{{ d.room }}</p>
        </div>
        <div class="dev-bot">
          <span class="pill" :class="d.online ? (d.on ? 'green' : 'gray') : 'red'"><i></i>{{ d.online ? (d.on ? 'Nyala' : 'Mati') : 'Offline' }}</span>
          <b>{{ d.watt }} W</b>
        </div>
      </article>
    </div>
    <div v-if="!filteredDevices.length" class="empty">Tidak ada perangkat di kategori ini</div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
const busyMap = ref({});
const roomFilter = ref('Semua');
const homeName = 'Rumah Utama';

const hour = new Date().getHours();
const currentHour = hour;
const greeting = computed(() => {
  const who = 'Nabil';
  if (hour < 11) return `Selamat pagi, ${who}`;
  if (hour < 15) return `Selamat siang, ${who}`;
  if (hour < 19) return `Selamat sore, ${who}`;
  return `Selamat malam, ${who}`;
});

const hourBars = [12,18,15,10,8,9,14,28,42,55,60,58,52,48,50,54,62,70,68,55,40,30,22,16];

const placeholderDevices = [
  { key: 'p1', nodeId: 'node-teras', devId: 'lamp', name: 'Lampu Teras', room: 'Teras', on: true, online: true, watt: 12, warn: false },
  { key: 'p2', nodeId: 'node-tamu', devId: 'plug', name: 'Smart Plug TV', room: 'Ruang tamu', on: false, online: true, watt: 0, warn: false },
  { key: 'p3', nodeId: 'node-dapur', devId: 'lamp', name: 'Lampu Dapur', room: 'Dapur', on: true, online: true, watt: 18, warn: false },
  { key: 'p4', nodeId: 'node-kamar', devId: 'lamp', name: 'Lampu Kamar', room: 'Kamar', on: false, online: false, watt: 0, warn: false },
  { key: 'p5', nodeId: 'node-garasi', devId: 'lamp', name: 'Lampu Garasi', room: 'Garasi', on: false, online: true, watt: 0, warn: true },
  { key: 'p6', nodeId: 'node-taman', devId: 'lamp', name: 'Lampu Taman', room: 'Taman', on: true, online: true, watt: 9, warn: false },
];

const liveDevices = computed(() => {
  const out = [];
  for (const n of nodes.list) {
    const devs = n.devs?.length ? n.devs : [{ id: 'device', on: false }];
    for (const d of devs) {
      out.push({
        key: `${n.id}:${d.id}`,
        nodeId: n.id,
        devId: d.id,
        name: d.id === 'device' ? n.id : d.id,
        room: n.id,
        on: Boolean(d.on),
        online: Boolean(n.online),
        watt: d.watt ?? 0,
        warn: false,
        busy: Boolean(busyMap.value[`${n.id}:${d.id}`]),
      });
    }
  }
  return out;
});

const devices = computed(() => liveDevices.value.length ? liveDevices.value : placeholderDevices.map(d => ({ ...d, busy: false })));
const roomChips = computed(() => {
  const rooms = new Set(devices.value.map(d => d.room));
  return ['Semua', ...Array.from(rooms)];
});
const filteredDevices = computed(() => {
  if (roomFilter.value === 'Semua') return devices.value;
  return devices.value.filter(d => d.room === roomFilter.value);
});
const activeCount = computed(() => devices.value.filter(d => d.on && d.online).length);
const offlineCount = computed(() => devices.value.filter(d => !d.online).length);
const totalCount = computed(() => devices.value.length);
const deviceDots = computed(() => devices.value.slice(0, 8).map(d => ({ on: d.on && d.online, offline: !d.online })));
const watts = computed(() => devices.value.filter(d => d.on).reduce((s, d) => s + (Number(d.watt) || 0), 0) || 48);
const amps = computed(() => (watts.value / 221).toFixed(2));

async function refresh() {
  await session.refreshHealth();
  await nodes.fetchAll();
}

async function onToggle(d) {
  if (!liveDevices.value.length) {
    d.on = !d.on;
    return;
  }
  const k = d.key;
  busyMap.value = { ...busyMap.value, [k]: true };
  try {
    await nodes.toggleDevice(d.nodeId, d.devId, !d.on);
  } catch (e) {
    alert(e.message || 'Gagal kirim perintah');
  } finally {
    busyMap.value = { ...busyMap.value, [k]: false };
  }
}
</script>
