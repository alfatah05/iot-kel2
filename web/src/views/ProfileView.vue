<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Kembali" @click="$router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div class="who-text"><small>Akun</small><strong>Profil</strong></div>
      </div>
    </header>

    <div class="hero glass" style="text-align:center">
      <div style="margin:0 auto 12px;width:72px;height:72px;border-radius:999px;background:#fff;display:flex;align-items:center;justify-content:center">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
      </div>
      <div class="big" style="justify-content:center"><b style="font-size:24px">{{ displayName }}</b></div>
      <div class="sub">{{ email }}</div>
    </div>

    <div class="sec"><h2>Akun</h2></div>
    <div class="s-card glass">
      <div class="s-row"><span class="s-label">Nama tampilan</span><span class="s-value">{{ displayName }}</span></div>
      <div class="s-row"><span class="s-label">Email</span><span class="s-value">{{ email }}</span></div>
    </div>

    <div class="sec"><h2>Lainnya</h2></div>
    <div class="s-card glass">
      <div class="s-row"><span class="s-label">Versi aplikasi</span><span class="s-value">1.0.0</span></div>
    </div>

    <div class="s-card glass">
      <button class="s-row danger" type="button" @click="logout"><span class="s-label">Keluar</span><span class="s-value">›</span></button>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useSessionStore } from '../stores/session.js';

const session = useSessionStore();
const router = useRouter();

const displayName = computed(() => session.user?.displayName || session.user?.email?.split('@')[0] || 'Pengguna');
const email = computed(() => session.user?.email || '—');

function logout() {
  session.logout();
  router.replace('/login');
}

onMounted(() => {
  session.refreshMe().catch(() => {});
});
</script>
