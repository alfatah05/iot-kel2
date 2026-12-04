<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
        <div class="who-text">
          <small>Rumah &amp; perangkat</small>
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
    <div class="s-card glass">
      <button
        v-for="d in devices"
        :key="d.id"
        class="s-dev"
        type="button"
        @click="$router.push(`/devices/${d.id}`)"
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
    <button class="btn-glass glass" type="button" style="margin-top:-4px" @click="openSheet('add-device')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
      Tambah perangkat
    </button>

    <div class="sec"><h2>Node (ESP32)</h2><span>{{ nodesList.length }}</span></div>
    <div class="s-card glass">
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
    <button class="btn-glass glass" type="button" style="margin-top:-4px" @click="openSheet('add-node')">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
      Tambah node
    </button>

    <div class="sec"><h2>Privasi &amp; keamanan</h2></div>
    <div class="s-card glass">
      <button class="s-row" type="button">
        <span class="s-label">Sesi aktif</span>
        <span class="s-value">1 perangkat
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
      <button class="s-row" type="button">
        <span class="s-label">Notifikasi email</span>
        <span class="s-value">Aktif
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
    </div>

    <div class="sec"><h2>Lainnya</h2></div>
    <div class="s-card glass">
      <button class="s-row" type="button">
        <span class="s-label">Bahasa</span>
        <span class="s-value">Indonesia
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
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

    <BottomSheet v-model="sheetOpen" :title="sheetTitle" :subtitle="sheetSub">
      <div v-if="sheetType === 'tarif'" class="field">
        <label>Rp per kWh</label>
        <div class="field-box glass"><input v-model.number="draft" type="number" step="0.1" inputmode="decimal" /></div>
      </div>
      <div v-else-if="sheetType === 'target'" class="field">
        <label>Target (kWh)</label>
        <div class="field-box glass"><input v-model.number="draft" type="number" inputmode="numeric" /></div>
      </div>
      <template v-else-if="sheetType === 'add-device'">
        <div class="field"><label>Nama</label><div class="field-box glass"><input v-model="draft" type="text" placeholder="Lampu Kamar 2" /></div></div>
        <div class="field"><label>Ruangan</label><div class="field-box glass"><input v-model="draft2" type="text" placeholder="Kamar" /></div></div>
      </template>
      <template v-else-if="sheetType === 'add-node'">
        <div class="field"><label>Nama node</label><div class="field-box glass"><input v-model="draft" type="text" placeholder="node-dapur" /></div></div>
        <div class="token-box">{{ newToken }}</div>
        <p style="margin:0;font-size:12px;color:var(--color-fg-muted)">Token hanya ditampilkan sekali.</p>
      </template>
      <template #actions>
        <button v-if="sheetType === 'add-node'" class="btn-primary" type="button" @click="copyToken">{{ copied ? 'Tersalin' : 'Salin token' }}</button>
        <button v-else class="btn-primary" type="button" @click="saveSheet">Simpan</button>
        <button class="btn-glass glass" type="button" @click="sheetOpen = false">{{ sheetType === 'add-node' ? 'Selesai' : 'Batal' }}</button>
      </template>
    </BottomSheet>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import BottomSheet from '../components/ui/BottomSheet.vue';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
const router = useRouter();

const tarif = ref(1444.7);
const targetKwh = ref(300);

const devices = computed(() => {
  if (nodes.list.length) {
    const out = [];
    for (const n of nodes.list) {
      const devs = n.devs?.length ? n.devs : [{ id: 'lampu', on: false }];
      for (const d of devs) {
        out.push({
          id: n.id,
          name: d.id === 'lampu' ? n.id : `${n.id}/${d.id}`,
          room: n.id,
          online: Boolean(n.online),
        });
      }
    }
    return out;
  }
  return [
    { id: 'node-teras', name: 'Lampu Teras', room: 'Teras', online: true },
    { id: 'node-tamu', name: 'Smart Plug TV', room: 'Ruang tamu', online: true },
    { id: 'node-dapur', name: 'Lampu Dapur', room: 'Dapur', online: true },
    { id: 'node-kamar', name: 'Lampu Kamar', room: 'Kamar', online: false },
  ];
});

const nodesList = computed(() => {
  if (nodes.list.length) {
    return nodes.list.map((n) => ({
      id: n.id,
      name: n.id,
      online: n.online,
      fw: n.fw,
    }));
  }
  return [
    { id: 'node-teras', name: 'node-teras', online: true, fw: '1.0.0' },
    { id: 'node-kamar', name: 'node-kamar', online: false, fw: '1.0.0' },
  ];
});

const sheetOpen = ref(false);
const sheetType = ref('');
const sheetTitle = ref('');
const sheetSub = ref('');
const draft = ref('');
const draft2 = ref('');
const newToken = ref('');
const copied = ref(false);

function formatNum(n) {
  return Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 });
}

function openSheet(type) {
  sheetType.value = type;
  copied.value = false;
  if (type === 'tarif') {
    sheetTitle.value = 'Tarif listrik';
    sheetSub.value = 'Dipakai untuk estimasi biaya';
    draft.value = tarif.value;
  } else if (type === 'target') {
    sheetTitle.value = 'Target bulanan';
    sheetSub.value = 'Progress di dashboard';
    draft.value = targetKwh.value;
  } else if (type === 'add-device') {
    sheetTitle.value = 'Tambah perangkat';
    sheetSub.value = 'Isi nama dan ruangan';
    draft.value = '';
    draft2.value = '';
  } else if (type === 'add-node') {
    sheetTitle.value = 'Node baru';
    sheetSub.value = 'Token hanya ditampilkan sekali';
    draft.value = 'node-baru';
    newToken.value = 'n_' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
  }
  sheetOpen.value = true;
}

function saveSheet() {
  if (sheetType.value === 'tarif') tarif.value = Number(draft.value) || tarif.value;
  else if (sheetType.value === 'target') targetKwh.value = Number(draft.value) || targetKwh.value;
  sheetOpen.value = false;
}

async function copyToken() {
  try {
    await navigator.clipboard.writeText(newToken.value);
    copied.value = true;
  } catch {
    alert(newToken.value);
  }
}

function logout() {
  session.logout();
  router.replace('/login');
}
</script>
