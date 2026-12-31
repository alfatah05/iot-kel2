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
        </button>
      </div>
    </header>

    <div class="s-card glass">
      <button class="s-row" type="button" @click="openSheet('tarif')">
        <span class="s-label">Tarif listrik</span>
        <span class="s-value">
          <strong>Rp {{ formatNum(tarif) }}</strong> / kWh
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
      <button class="s-row" type="button" @click="openSheet('target')">
        <span class="s-label">Target bulanan</span>
        <span class="s-value">
          <strong>{{ targetKwh }}</strong> kWh
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
    </div>

    <div class="sec"><h2>Perangkat</h2><span>{{ devices.length }}</span></div>
    <div v-if="!devices.length" class="empty">Belum ada perangkat. Nyalakan ESP agar muncul otomatis.</div>
    <div v-else class="s-card glass">
      <button
        v-for="d in devices"
        :key="d.key"
        class="s-dev"
        type="button"
        @click="$router.push(`/devices/${d.nodeId}`)"
      >
        <div class="dev-ic" :class="d.online ? 'on' : 'offline'" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
        </div>
        <div class="nm">
          <h3>{{ d.name }}</h3>
          <p>{{ d.room }}</p>
        </div>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
      </button>
    </div>

    <div class="sec"><h2>Node (ESP32)</h2><span>{{ nodesList.length }}</span></div>
    <div v-if="!nodesList.length" class="empty">Belum ada node. Upload firmware dengan NODE_ID baru.</div>
    <div v-else class="s-card glass">
      <button
        v-for="n in nodesList"
        :key="n.id"
        class="s-dev"
        type="button"
        @click="$router.push(`/devices/${n.id}`)"
      >
        <div class="dev-ic" :class="n.online ? 'on' : 'offline'" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="14" height="10" rx="2"/><path d="M9 17v2"/><path d="M15 17v2"/><path d="M9 12h6"/></svg>
        </div>
        <div class="nm">
          <h3>{{ n.name || n.id }}</h3>
          <p>{{ n.online ? 'Online' : 'Offline' }}{{ n.fw ? ` · fw ${n.fw}` : '' }}</p>
        </div>
        <span class="pill" :class="n.online ? 'green' : 'red'"><i></i>{{ n.online ? 'Online' : 'Offline' }}</span>
      </button>
    </div>

    <div class="sec"><h2>Lainnya</h2></div>
    <div class="s-card glass">
      <div class="s-row">
        <span class="s-label">Versi aplikasi</span>
        <span class="s-value">1.0.0</span>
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

    <BottomSheet v-model="sheetOpen" :title="sheetTitle" :subtitle="sheetSub">
      <div v-if="sheetType === 'tarif'" class="field">
        <label>Rp per kWh</label>
        <div class="field-box glass"><input v-model.number="draft" type="number" step="0.1" inputmode="decimal" /></div>
      </div>
      <div v-else-if="sheetType === 'target'" class="field">
        <label>Target (kWh)</label>
        <div class="field-box glass"><input v-model.number="draft" type="number" inputmode="numeric" /></div>
      </div>
      <template #actions>
        <button class="btn-primary" type="button" :disabled="busy" @click="saveSheet">{{ busy ? 'Menyimpan…' : 'Simpan' }}</button>
        <button class="btn-glass glass" type="button" @click="sheetOpen = false">Batal</button>
      </template>
    </BottomSheet>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import BottomSheet from '../components/ui/BottomSheet.vue';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';
import { api } from '../api/client.js';

const session = useSessionStore();
const nodes = useNodesStore();
const router = useRouter();

const tarif = ref(1444.7);
const targetKwh = ref(300);
const busy = ref(false);

const devices = computed(() => {
  const out = [];
  for (const n of nodes.list) {
    const devs = n.devs?.length ? n.devs : [{ id: 'lampu', on: false }];
    for (const d of devs) {
      out.push({
        key: `${n.id}:${d.id}`,
        nodeId: n.id,
        name: d.id === 'lampu' ? n.id : `${n.id}/${d.id}`,
        room: n.id,
        online: Boolean(n.online),
      });
    }
  }
  return out;
});

const nodesList = computed(() =>
  nodes.list.map((n) => ({
    id: n.id,
    name: n.id,
    online: Boolean(n.online),
    fw: n.fw,
  })),
);

const sheetOpen = ref(false);
const sheetType = ref('');
const sheetTitle = ref('');
const sheetSub = ref('');
const draft = ref(0);

function formatNum(n) {
  return Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 });
}

function openSheet(type) {
  sheetType.value = type;
  if (type === 'tarif') {
    sheetTitle.value = 'Tarif listrik';
    sheetSub.value = 'Dipakai untuk estimasi biaya';
    draft.value = tarif.value;
  } else if (type === 'target') {
    sheetTitle.value = 'Target bulanan';
    sheetSub.value = 'Progress di dashboard';
    draft.value = targetKwh.value;
  }
  sheetOpen.value = true;
}

async function saveSheet() {
  busy.value = true;
  try {
    if (sheetType.value === 'tarif') tarif.value = Number(draft.value) || tarif.value;
    else if (sheetType.value === 'target') targetKwh.value = Number(draft.value) || targetKwh.value;
    await api.saveSettings({ tariffPerKwh: tarif.value, monthlyTargetKwh: targetKwh.value });
    await session.refreshSettings();
    sheetOpen.value = false;
  } catch (e) {
    alert(e.message || 'Gagal menyimpan');
  } finally {
    busy.value = false;
  }
}

function logout() {
  session.logout();
  router.replace('/login');
}

onMounted(async () => {
  await session.refreshSettings();
  if (session.settings) {
    tarif.value = session.settings.tariffPerKwh || tarif.value;
    targetKwh.value = session.settings.monthlyTargetKwh || targetKwh.value;
  }
});
</script>
