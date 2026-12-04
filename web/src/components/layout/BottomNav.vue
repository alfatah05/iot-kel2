<template>
  <nav class="bottom-nav" aria-label="Navigasi utama">
    <RouterLink to="/" :class="{ active: is('dashboard') }">
      <i class="ph ph-squares-four"></i><span>Home</span>
    </RouterLink>
    <RouterLink to="/usage" :class="{ active: is('usage') }">
      <i class="ph ph-lightning"></i><span>Usage</span>
    </RouterLink>
    <RouterLink to="/activity" :class="{ active: is('activity') }">
      <i class="ph ph-pulse"></i><span>Activity</span>
    </RouterLink>
    <RouterLink to="/settings" :class="{ active: is('settings') }">
      <i class="ph ph-sliders-horizontal"></i><span>Setting</span>
    </RouterLink>
  </nav>
</template>

<script setup>
import { useRoute } from 'vue-router';
const route = useRoute();
function is(name) {
  return route.name === name;
}
</script>
