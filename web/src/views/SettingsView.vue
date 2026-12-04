<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
        <div class="who-text"><small>Rumah &amp; perangkat</small><strong>Pengaturan</strong></div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Notifikasi" @click="$router.push('/notifications')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
          <span class="dot"></span>
        </button>
      </div>
    </header>

    <div class="s-card glass">
      <button class="s-row" type="button" @click="openSheet('tarif')">
        <span class="s-label">Tarif listrik</span>
        <span class="s-value"><strong>Rp {{ formatNum(tarif) }}</strong> / kWh ›</span>
      </button>
      <button class="s-row" type="button" @click="openSheet('target')">
        <span class="s-label">Target bulanan</span>
        <span class="s-value"><strong>{{ targetKwh }}</strong> kWh ›</span>
      </button>
    </div>

    <div class="sec"><h2>Perangkat</h2><span>{{ devices.length }}</span></div>
    <div class="s-card glass">
      <button v-for="d in devices" :key="d.id" class="s-row" type="button" @click="$router.push(`/devices/${d.id}`)">
        <span class="s-label">{{ d.name }} · {{ d.room }}</span>
        <span class="s-value">›</span>
      </button>
    </div>
    <button class="btn-glass glass" type="button" style="margin-top:-4px" @click="openSheet('add-device')">+ Tambah perangkat</button>

    <div class="sec"><h2>Node (ESP32)</h2><span>{{ nodesList.length }}</span></div>
    <div class="s-card glass">
      <button v-for="n in nodesList" :key="n.id" class="s-row" type="button" @click="$router.push(`/devices/${n.id}`)">
        <span class="s-label">{{ n.id }}</span>
        <span class="s-value"><span class="pill" :class="n.online ? 'green' : 'red'"><i></i>{{ n.online ? 'Online' : 'Offline' }}</span></span>
      </button>
    </div>
    <button class="btn-glass glass" type="button" style="margin-top:-4px" @click="openSheet('add-node')">+ Tambah node</button>

    <div class="sec"><h2>Akun</h2></div>
    <div class="s-card glass">
      <div class="s-row"><span class="s-label">Email</span><span class="s-value">nabil@rumah.id</span></div>
      <button class="s-row danger" type="button" @click="logout"><span class="s-label">Keluar</span><span class="s-value">›</span></button>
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
const devices = ref([
  { id: 'node-teras', name: 'Lampu Teras', room: 'Teras' },
  { id: 'node-tamu', name: 'Smart Plug TV', room: 'Ruang tamu' },
  { id: 'node-dapur', name: 'Lampu Dapur', room: 'Dapur' },
  { id: 'node-kamar', name: 'Lampu Kamar', room: 'Kamar' },
]);

const nodesList = computed(() => {
  if (nodes.list.length) return nodes.list.map(n => ({ id: n.id, online: n.online }));
  return [{ id: 'node-teras', online: true }, { id: 'node-kamar', online: false }];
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
  if (type === 'tarif') { sheetTitle.value = 'Tarif listrik'; sheetSub.value = 'Dipakai untuk estimasi biaya'; draft.value = tarif.value; }
  else if (type === 'target') { sheetTitle.value = 'Target bulanan'; sheetSub.value = 'Progress di dashboard'; draft.value = targetKwh.value; }
  else if (type === 'add-device') { sheetTitle.value = 'Tambah perangkat'; sheetSub.value = 'Isi nama dan ruangan'; draft.value = ''; draft2.value = ''; }
  else if (type === 'add-node') {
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
  else if (sheetType.value === 'add-device') {
    if (!draft.value.trim()) return;
    const id = 'node-' + (draft2.value || draft.value).toLowerCase().replace(/\s+/g, '-');
    devices.value.push({ id, name: draft.value.trim(), room: draft2.value.trim() || '—' });
  }
  sheetOpen.value = false;
}

async function copyToken() {
  try { await navigator.clipboard.writeText(newToken.value); copied.value = true; }
  catch { alert(newToken.value); }
}

function logout() { session.logout(); router.replace('/login'); }
</script>
