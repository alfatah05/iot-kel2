<template>
  <nav class="nav" aria-label="Navigasi utama">
    <RouterLink to="/" custom v-slot="{ navigate, isActive }">
      <button type="button" :class="{ active: isActive }" aria-label="Dashboard" :aria-current="isActive ? 'page' : undefined" @click="navigate">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
      </button>
    </RouterLink>
    <RouterLink to="/usage" custom v-slot="{ navigate, isActive }">
      <button type="button" :class="{ active: isActive }" aria-label="Usage" :aria-current="isActive ? 'page' : undefined" @click="navigate">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>
      </button>
    </RouterLink>
    <RouterLink to="/activity" custom v-slot="{ navigate, isActive }">
      <button type="button" :class="{ active: isActive }" aria-label="Activity" :aria-current="isActive ? 'page' : undefined" @click="navigate">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>
      </button>
    </RouterLink>
    <RouterLink to="/settings" custom v-slot="{ navigate, isActive }">
      <button type="button" :class="{ active: isActive }" aria-label="Setting" :aria-current="isActive ? 'page' : undefined" @click="navigate">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3"/><path d="M11 7h9"/><circle cx="9" cy="7" r="2"/><path d="M4 12h9"/><path d="M17 12h3"/><circle cx="15" cy="12" r="2"/><path d="M4 17h5"/><path d="M13 17h7"/><circle cx="11" cy="17" r="2"/></svg>
      </button>
    </RouterLink>
  </nav>
</template>

<script setup>
</script>
