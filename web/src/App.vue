<template>
  <div class="app-shell" :class="{ 'no-nav': hideNav }">
    <RouterView />
    <BottomNav v-if="!hideNav" />
  </div>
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
  if (session.isAuthed) await nodes.fetchAll();
  timer = setInterval(async () => {
    await session.refreshHealth();
    if (session.isAuthed) await nodes.fetchAll();
  }, 5000);
});
onUnmounted(() => { if (timer) clearInterval(timer); });
</script>
