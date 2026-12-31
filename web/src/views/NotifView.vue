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

    <div class="empty">Belum ada notifikasi. Aktivitas perangkat akan muncul di halaman Aktivitas.</div>
  </div>
</template>

<script setup>
// Notifikasi khusus belum diimplementasi. Gunakan halaman Aktivitas untuk riwayat.
</script>
