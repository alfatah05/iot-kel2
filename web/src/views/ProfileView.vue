<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Kembali" @click="$router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div class="who-text">
          <small>Akun</small>
          <strong>Profil</strong>
        </div>
      </div>
    </header>

    <div class="hero glass" style="text-align:center">
      <div class="logo" style="margin:0 auto 12px;width:72px;height:72px;border-radius:999px;background:#fff;display:flex;align-items:center;justify-content:center">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
      </div>
      <div class="big" style="justify-content:center"><b style="font-size:24px">Nabil</b></div>
      <div class="sub">nabil@rumah.id</div>
    </div>

    <div class="sec"><h2>Akun</h2></div>
    <div class="s-card glass">
      <button class="s-row" type="button">
        <span class="s-label">Nama tampilan</span>
        <span class="s-value">Nabil</span>
      </button>
      <button class="s-row" type="button">
        <span class="s-label">Email</span>
        <span class="s-value">nabil@rumah.id</span>
      </button>
      <button class="s-row" type="button">
        <span class="s-label">Ubah password</span>
        <span class="s-value">›</span>
      </button>
    </div>

    <div class="sec"><h2>Lainnya</h2></div>
    <div class="s-card glass">
      <div class="s-row">
        <span class="s-label">Bahasa</span>
        <span class="s-value">Indonesia</span>
      </div>
      <div class="s-row">
        <span class="s-label">Versi aplikasi</span>
        <span class="s-value">1.0.0-preview</span>
      </div>
    </div>

    <div class="s-card glass">
      <button class="s-row danger" type="button" @click="logout">
        <span class="s-label">Keluar</span>
        <span class="s-value">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--status-error)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router';
import { useSessionStore } from '../stores/session.js';
const session = useSessionStore();
const router = useRouter();
function logout() {
  session.logout();
  router.replace('/login');
}
</script>
