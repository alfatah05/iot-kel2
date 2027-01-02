<template>
  <div class="glow a" aria-hidden="true"></div>
  <div class="glow b" aria-hidden="true"></div>
  <div class="app" :class="{ 'no-nav-pad': hideNav }">
    <header v-show="showHeader" class="app-header">
      <div class="who">
        <div class="who-text"><strong>{{ pageTitle }}</strong></div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Notifikasi" @click="$router.push('/notifications')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
        </button>
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
      </div>
    </header>
    <RouterView v-slot="{ Component }">
      <Transition name="view" mode="out-in" @after-leave="onAfterLeave">
        <component :is="Component" :key="route.path" />
      </Transition>
    </RouterView>
  </div>
  <BottomNav v-if="!hideNav" />
  <AppDialog />
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BottomNav from './components/layout/BottomNav.vue';
import AppDialog from './components/ui/AppDialog.vue';
import { useSessionStore } from './stores/session.js';
import { useNodesStore } from './stores/nodes.js';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const nodes = useNodesStore();
const hideNav = computed(() => Boolean(route.meta.hideNav));
const isPublic = computed(() => Boolean(route.meta.public));

// header utama tetap selama halaman lama keluar, kecuali halaman login
const headerShown = ref(!route.meta.hideNav && !route.meta.public);
const showHeader = computed(() => {
  if (isPublic.value) return false;
  if (!hideNav.value) return true;
  return headerShown.value;
});
watch(hideNav, (hide) => {
  if (!hide && !isPublic.value) headerShown.value = true;
});
function onAfterLeave() {
  if (hideNav.value || isPublic.value) headerShown.value = false;
}

const titles = {
  dashboard: 'Dashboard',
  usage: 'Usage',
  activity: 'Aktivitas',
  settings: 'Pengaturan',
};
const pageTitle = computed(() => titles[route.name] || '');

let timer = null;
onMounted(async () => {
  headerShown.value = !hideNav.value && !isPublic.value;
  await session.refreshHealth();
  if (session.isAuthed) await session.refreshMe().catch(() => {});
  if (session.isAuthed) await nodes.fetchAll();
  timer = setInterval(async () => {
    await session.refreshHealth();
    if (session.isAuthed) await nodes.fetchAll();
  }, 5000);
});
onUnmounted(() => { if (timer) clearInterval(timer); });
</script>

<style>
.app.no-nav-pad { padding-bottom: max(24px, env(safe-area-inset-bottom)); }
.app-header {
  display: flex; align-items: center; justify-content: space-between;
  min-height: 36px; gap: 10px;
  margin-bottom: 12px;
  background: transparent;
}
.view > * { animation: rise 420ms cubic-bezier(.22,.61,.36,1) both; }
.view > *:nth-child(1) { animation-delay: 0ms; }
.view > *:nth-child(2) { animation-delay: 40ms; }
.view > *:nth-child(3) { animation-delay: 80ms; }
.view > *:nth-child(4) { animation-delay: 120ms; }
.view > *:nth-child(5) { animation-delay: 160ms; }
.view > *:nth-child(n+6) { animation-delay: 200ms; }
@keyframes rise {
  from { opacity: 0; transform: translateY(24px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
