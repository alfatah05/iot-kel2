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
    </header>

    <div v-if="loading" class="empty">Memuat…</div>
    <div v-else-if="failed" class="empty">Gagal memuat notifikasi. Coba buka lagi.</div>
    <div v-else-if="!items.length" class="empty">Belum ada notifikasi.</div>
    <div v-else class="ulist">
      <article v-for="item in items" :key="item.id" class="ucard glass">
        <div class="ucard-top">
          <div class="dev-ic" :class="{ offline: item.kind === 'offline' }" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
          </div>
          <div class="nm">
            <h3>{{ item.title }}</h3>
            <p>{{ item.sub }}</p>
          </div>
          <div class="val"><span>{{ when(item) }}</span></div>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { api } from '../api/client.js';

const items = ref([]);
const loading = ref(true);
const failed = ref(false);

function when(item) {
  if (item.kind === 'usage') return 'Info harian';
  return new Date(item.ts * 1000).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  });
}

onMounted(async () => {
  try {
    const data = await api.notifications();
    items.value = data.items || [];
    localStorage.setItem('iot_notif_seen', String(Math.floor(Date.now() / 1000)));
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
});
</script>
