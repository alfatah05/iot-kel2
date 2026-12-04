<template>
  <div class="page">
    <PageHeader title="Setting" subtitle="Perangkat & sistem" @refresh="nodes.fetchAll()" />

    <div class="section-title"><span>Node MQTT</span></div>
    <div class="list-card">
      <button
        v-for="n in nodes.list"
        :key="n.id"
        type="button"
        class="list-row"
        @click="$router.push(`/devices/${n.id}`)">
        <div>
          <div style="font-weight:600">{{ n.id }}</div>
          <div class="muted" style="font-size:12px">{{ n.online ? 'online' : 'offline' }} · {{ n.mode || '—' }}</div>
        </div>
        <i class="ph ph-caret-right chev"></i>
      </button>
      <div v-if="!nodes.list.length" class="empty">Belum ada node terdaftar</div>
    </div>

    <div class="section-title"><span>Sistem</span></div>
    <div class="list-card">
      <div class="list-row" style="cursor:default">
        <div>
          <div style="font-weight:600">MQTT</div>
          <div class="muted" style="font-size:12px">{{ session.health?.mqttConnected ? 'connected' : 'disconnected' }}</div>
        </div>
      </div>
      <div class="list-row" style="cursor:default">
        <div>
          <div style="font-weight:600">API health</div>
          <div class="muted" style="font-size:12px">stage {{ session.health?.stage }} · {{ session.health?.transport }}</div>
        </div>
      </div>
      <button type="button" class="list-row" @click="$router.push('/profile')">
        <div>
          <div style="font-weight:600">Profil & token</div>
          <div class="muted" style="font-size:12px">Kelola sesi browser</div>
        </div>
        <i class="ph ph-caret-right chev"></i>
      </button>
    </div>
  </div>
</template>

<script setup>
import PageHeader from '../components/layout/PageHeader.vue';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
</script>
