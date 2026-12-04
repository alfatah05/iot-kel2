<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Kembali" @click="$router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div class="who-text">
          <small>Pemberitahuan</small>
          <strong>Notifikasi</strong>
        </div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Tandai semua dibaca" @click="markAll">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>
        </button>
      </div>
    </header>

    <div class="chips" role="tablist" aria-label="Filter notifikasi">
      <button v-for="f in filters" :key="f.id" type="button" class="chip" :class="{ active: filter === f.id }" @click="filter = f.id">{{ f.label }}</button>
    </div>

    <div class="ulist">
      <article v-for="n in filtered" :key="n.id" class="ucard glass" :style="n.unread ? '' : 'opacity:.72'">
        <div class="ucard-top">
          <div class="dev-ic" :class="{ offline: n.kind === 'alert', warn: n.kind === 'warn' }" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
          </div>
          <div class="nm">
            <h3>{{ n.title }}</h3>
            <p>{{ n.body }}</p>
          </div>
          <div class="val"><b>{{ n.time }}</b></div>
        </div>
      </article>
    </div>
    <div v-if="!filtered.length" class="empty">Tidak ada notifikasi</div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';

const filter = ref('all');
const filters = [
  { id: 'all', label: 'Semua' },
  { id: 'unread', label: 'Belum dibaca' },
  { id: 'alert', label: 'Peringatan' },
];

const items = ref([
  { id: 1, kind: 'alert', unread: true, title: 'Kamera Teras offline', body: 'Perangkat tidak merespons sejak 18:05', time: '18:06' },
  { id: 2, kind: 'warn', unread: true, title: 'Pemakaian tinggi', body: 'Lampu Teras sudah menyala 6 jam', time: '16:10' },
  { id: 3, kind: 'info', unread: false, title: 'Firmware terbaru', body: 'node-teras siap di-update ke 1.0.1', time: 'Kemarin' },
]);

const filtered = computed(() => {
  if (filter.value === 'unread') return items.value.filter(i => i.unread);
  if (filter.value === 'alert') return items.value.filter(i => i.kind === 'alert' || i.kind === 'warn');
  return items.value;
});

function markAll() {
  items.value = items.value.map(i => ({ ...i, unread: false }));
}
</script>
