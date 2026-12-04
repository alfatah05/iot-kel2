<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
        <div class="who-text">
          <small>Rumah & perangkat</small>
          <strong>Pengaturan</strong>
        </div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Notifikasi" @click="$router.push('/notifications')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
          <span class="dot"></span>
        </button>
      </div>
    </header>

    <div class="s-card glass">
      <button class="s-row" type="button">
        <span class="s-label">Tarif listrik</span>
        <span class="s-value"><strong>Rp 1.444,7</strong> / kWh
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
      <button class="s-row" type="button">
        <span class="s-label">Target bulanan</span>
        <span class="s-value"><strong>300</strong> kWh
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
    </div>

    <div class="sec"><h2>Perangkat</h2><span>{{ devices.length }}</span></div>
    <div class="s-card glass">
      <button v-for="d in devices" :key="d.id" class="s-row" type="button" @click="$router.push(`/devices/${d.id}`)">
        <span class="s-label">{{ d.name }} · {{ d.room }}</span>
        <span class="s-value">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
    </div>
    <button class="btn-glass glass" type="button" style="margin-top:-4px">+ Tambah perangkat</button>

    <div class="sec"><h2>Node (ESP32)</h2><span>{{ nodesList.length }}</span></div>
    <div class="s-card glass">
      <button v-for="n in nodesList" :key="n.id" class="s-row" type="button" @click="$router.push(`/devices/${n.id}`)">
        <span class="s-label">{{ n.id }}</span>
        <span class="s-value">
          <span class="pill" :class="n.online ? 'green' : 'red'"><i></i>{{ n.online ? 'Online' : 'Offline' }}</span>
        </span>
      </button>
    </div>

    <div class="sec"><h2>Akun</h2></div>
    <div class="s-card glass">
      <div class="s-row">
        <span class="s-label">Email</span>
        <span class="s-value">nabil@rumah.id</span>
      </div>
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
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
const router = useRouter();

const devices = [
  { id: 'node-teras', name: 'Lampu Teras', room: 'Teras' },
  { id: 'node-tamu', name: 'Smart Plug TV', room: 'Ruang tamu' },
  { id: 'node-dapur', name: 'Lampu Dapur', room: 'Dapur' },
  { id: 'node-kamar', name: 'Lampu Kamar', room: 'Kamar' },
];

const nodesList = computed(() => {
  if (nodes.list.length) {
    return nodes.list.map(n => ({ id: n.id, online: n.online }));
  }
  return [
    { id: 'node-teras', online: true },
    { id: 'node-kamar', online: false },
  ];
});

function logout() {
  session.logout();
  router.replace('/login');
}
</script>
