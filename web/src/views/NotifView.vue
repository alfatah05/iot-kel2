<template>
  <div class="page">
    <PageHeader title="Notifikasi" back :show-notif="false" :show-refresh="false" />
    <div class="glass empty">Belum ada notifikasi push. Event node muncul di Activity.</div>
  </div>
</template>

<script setup>
import PageHeader from '../components/layout/PageHeader.vue';
</script>
