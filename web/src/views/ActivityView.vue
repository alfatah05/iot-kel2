<template>
  <div class="view">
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

    <div v-if="!filteredGroups.length" class="empty">Belum ada aktifitas</div>

    <template v-for="group in filteredGroups" :key="group.day">
      <div class="sec"><h2>{{ group.day }}</h2><span></span></div>
      <div class="ulist">
        <article v-for="(item, i) in group.items" :key="i" class="ucard glass">
          <div class="ucard-top">
            <div class="dev-ic" :class="{ online: item.event === 'came_online', offline: item.event === 'went_offline' }" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4"/><path d="M12 17v4"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <div class="nm">
              <h3>{{ item.title }}</h3>
              <p>{{ item.sub }}</p>
            </div>
            <div class="val"><b>{{ item.time }}</b></div>
          </div>
        </article>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../api/client.js';

const filter = ref('all');
const filters = [
  { id: 'all', label: 'Semua' },
  { id: 'manual', label: 'Manual' },
  { id: 'config', label: 'Setelan' },
  { id: 'status', label: 'Status' },
];

const liveItems = ref([]);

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

const groups = computed(() => {
  const map = new Map();
  for (const item of liveItems.value) {
    const day = dayLabel(item.ts);
    if (!map.has(day)) map.set(day, []);
    map.get(day).push({
      kind: item.kind,
      event: item.event,
      title: item.title || item.event_kind || 'Aktivitas',
      sub: item.sub || [item.nodeId, item.device_id].filter(Boolean).join(' · '),
      time: item.time || '',
    });
  }
  return Array.from(map.entries()).map(([day, items]) => ({ day, items }));
});

const filteredGroups = computed(() => {
  if (filter.value === 'all') return groups.value;
  return groups.value
    .map((g) => ({ ...g, items: g.items.filter((i) => i.kind === filter.value) }))
    .filter((g) => g.items.length);
});

async function load() {
  try {
    const data = await api.activity(100);
    liveItems.value = data.items || [];
  } catch {
    liveItems.value = [];
  }
}

onMounted(load);
</script>
