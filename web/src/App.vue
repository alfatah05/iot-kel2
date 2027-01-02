<template>
  <div class="glow a" aria-hidden="true"></div>
  <div class="glow b" aria-hidden="true"></div>
  <div class="app" :class="{ 'no-nav-pad': hideNav }">
    <RouterView v-slot="{ Component }">
      <Transition name="view" mode="out-in">
        <component :is="Component" />
      </Transition>
    </RouterView>
  </div>
  <div v-if="!hideNav" class="fade" aria-hidden="true"></div>
  <BottomNav v-if="!hideNav" />
</template>

<script setup>
import { computed, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import BottomNav from './components/layout/BottomNav.vue';
import { useSessionStore } from './stores/session.js';
import { useNodesStore } from './stores/nodes.js';

const route = useRoute();
const session = useSessionStore();
const nodes = useNodesStore();
const hideNav = computed(() => Boolean(route.meta.hideNav));

let timer = null;
onMounted(async () => {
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
</style>
