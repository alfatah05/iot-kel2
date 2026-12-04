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
        <button class="icon-btn glass" type="button" aria-label="Refresh" @click="load">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>
        </button>
      </div>
    </header>

    <div class="chips" role="tablist">
      <button v-for="f in filters" :key="f.id" type="button" class="chip" :class="{ active: filter === f.id }" @click="filter = f.id">{{ f.label }}</button>
    </div>

    <div v-if="loading" class="empty">Memuat…</div>
    <div v-else-if="!filtered.length" class="empty">Belum ada aktivitas. Toggle perangkat atau tunggu telemetri ESP.</div>
    <div v-else class="ulist">
      <article v-for="(item, i) in filtered" :key="item.id || i" class="ucard glass">
        <div class="ucard-top">
          <div class="dev-ic" :class="{ offline: item.kind === 'status' }" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4"/><path d="M12 17v4"/><circle cx="12" cy="12" r="3"/></svg>
          </div>
          <div class="nm">
            <h3>{{ item.title }}</h3>
            <p>{{ item.sub }}</p>
          </div>
          <div class="val"><b>{{ item.time || formatTs(item.ts) }}</b></div>
        </div>
        <div v-if="item.pill" class="dev-bot">
          <span class="pill" :class="item.pillClass || 'gray'"><i></i>{{ item.pill }}</span>
        </div>
      </article>
    </div>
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
];
const loading = ref(false);
const items = ref([]);

const filtered = computed(() => {
  if (filter.value === 'all') return items.value;
  return items.value.filter((i) => i.kind === filter.value);
});

function formatTs(ts) {
  if (!ts) return '';
  return new Date(ts * 1000).toLocaleString('id-ID', {
    hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short', timeZone: 'Asia/Jakarta',
  });
}

async function load() {
  loading.value = true;
  try {
    const data = await api.activity(80);
    items.value = data.items || [];
  } catch (e) {
    items.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>
