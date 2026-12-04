<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
        <div class="who-text">
          <small>Riwayat kejadian</small>
          <strong>Aktivitas</strong>
        </div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Notifikasi" @click="$router.push('/notifications')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
        </button>
      </div>
    </header>

    <div class="chips" role="tablist" aria-label="Filter aktivitas">
      <button
        v-for="f in filters"
        :key="f.id"
        type="button"
        class="chip"
        :class="{ active: filter === f.id }"
        @click="filter = f.id"
      >{{ f.label }}</button>
    </div>

    <template v-for="group in filteredGroups" :key="group.day">
      <div class="sec"><h2>{{ group.day }}</h2><span></span></div>
      <div class="ulist">
        <article v-for="(item, i) in group.items" :key="i" class="ucard glass">
          <div class="ucard-top">
            <div class="dev-ic" :class="{ offline: item.kind === 'status', warn: item.kind === 'warn' }" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4"/><path d="M12 17v4"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <div class="nm">
              <h3>{{ item.title }}</h3>
              <p>{{ item.sub }}</p>
            </div>
            <div class="val"><b>{{ item.time }}</b></div>
          </div>
          <div v-if="item.pill" class="dev-bot">
            <span class="pill" :class="item.pillClass"><i></i>{{ item.pill }}</span>
          </div>
        </article>
      </div>
    </template>

    <button class="btn-glass glass" type="button" style="margin-top:4px" @click="load">Muat lagi</button>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../api/client.js';

const filter = ref('all');
const filters = [
  { id: 'all', label: 'Semua' },
  { id: 'cmd', label: 'Perintah' },
  { id: 'status', label: 'Status' },
  { id: 'warn', label: 'Peringatan' },
];

const designGroups = [
  {
    day: 'Hari ini',
    items: [
      { kind: 'cmd', title: 'Lampu Teras dimatikan', sub: 'oleh Kamu', time: '19:42', pill: null },
      { kind: 'status', title: 'Kamera Teras offline', sub: 'Tidak merespons', time: '18:05', pill: 'Offline', pillClass: 'red' },
      { kind: 'cmd', title: 'Lampu Dapur dinyalakan', sub: 'mode otomatis', time: '17:20', pill: null },
      { kind: 'warn', title: 'Lampu Teras menyala lama', sub: 'Sudah 6 jam', time: '16:10', pill: 'Saran', pillClass: 'amber' },
    ],
  },
  {
    day: 'Kemarin',
    items: [
      { kind: 'cmd', title: 'Smart Plug TV dimatikan', sub: 'oleh Kamu', time: '23:05', pill: null },
      { kind: 'status', title: 'node-kamar online', sub: 'Koneksi pulih', time: '08:12', pill: 'Online', pillClass: 'green' },
    ],
  },
];

const liveItems = ref([]);
const useLive = ref(false);

function dayLabel(ts) {
  if (!ts) return 'Lainnya';
  const d = new Date(ts * 1000);
  const today = new Date();
  const yday = new Date();
  yday.setDate(today.getDate() - 1);
  const same = (a, b) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, today)) return 'Hari ini';
  if (same(d, yday)) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });
}

const liveGroups = computed(() => {
  const map = new Map();
  for (const item of liveItems.value) {
    const day = dayLabel(item.ts);
    if (!map.has(day)) map.set(day, []);
    map.get(day).push({
      kind: item.kind || 'cmd',
      title: item.title,
      sub: item.sub,
      time: item.time || '',
      pill: item.pill || null,
      pillClass: item.pillClass || 'gray',
    });
  }
  return Array.from(map.entries()).map(([day, items]) => ({ day, items }));
});

const groups = computed(() => (useLive.value && liveGroups.value.length ? liveGroups.value : designGroups));

const filteredGroups = computed(() => {
  if (filter.value === 'all') return groups.value;
  return groups.value
    .map((g) => ({ ...g, items: g.items.filter((i) => i.kind === filter.value) }))
    .filter((g) => g.items.length);
});

async function load() {
  try {
    const data = await api.activity(80);
    const items = data.items || [];
    if (items.length) {
      liveItems.value = items;
      useLive.value = true;
    }
  } catch {
    /* keep design */
  }
}

onMounted(load);
</script>
