<template>
  <header class="page-header">
    <div class="left" style="display:flex;align-items:center;gap:12px;min-width:0;flex:1">
      <button v-if="back" type="button" class="icon-btn" aria-label="Kembali" @click="$router.back()">
        <i class="ph ph-arrow-left"></i>
      </button>
      <button v-else-if="showUser" type="button" class="icon-btn" aria-label="Profil" @click="$router.push('/profile')">
        <i class="ph ph-user"></i>
      </button>
      <div class="titles">
        <div class="greeting">{{ title }}</div>
        <div v-if="subtitle" class="sub">{{ subtitle }}</div>
      </div>
    </div>
    <div class="actions">
      <button v-if="showNotif" type="button" class="icon-btn" aria-label="Notifikasi" @click="$router.push('/notifications')">
        <i class="ph ph-bell"></i>
      </button>
      <button v-if="showRefresh" type="button" class="icon-btn" aria-label="Refresh" @click="$emit('refresh')">
        <i class="ph ph-arrow-clockwise"></i>
      </button>
    </div>
  </header>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  back: { type: Boolean, default: false },
  showUser: { type: Boolean, default: false },
  showNotif: { type: Boolean, default: true },
  showRefresh: { type: Boolean, default: true },
});
defineEmits(['refresh']);
</script>
