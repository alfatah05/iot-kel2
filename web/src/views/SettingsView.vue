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
      <button class="s-row" type="button" @click="openSheet('tegangan')">
        <span class="s-label">Tegangan listrik</span>
        <span class="s-value">
          <strong>{{ voltage }}</strong> V
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
        </span>
      </button>
    </div>

    <div class="sec"><h2>Perangkat</h2><span>{{ devices.length }}</span></div>
    <div v-if="!devices.length" class="empty">Belum ada perangkat. Claim node dulu agar muncul di sini.</div>
    <div v-else class="s-card glass">
      <div
        v-for="d in devices"
        :key="d.key"
        class="s-dev"
        role="button"
        tabindex="0"
        @click="$router.push(`/devices/${d.nodeId}`)"
        @keydown.enter.prevent="$router.push(`/devices/${d.nodeId}`)"
      >
        <div class="dev-ic" :class="d.online ? 'on' : 'offline'" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
        </div>
        <div class="nm" style="flex:1;min-width:0">
          <h3>{{ d.name }}</h3>
          <p>Node {{ d.nodeLabel }} · {{ d.devId }}</p>
        </div>
        <button class="icon-btn glass" type="button" style="width:36px;height:36px;flex-shrink:0" aria-label="Ubah nama perangkat" @click.stop="openRenameDevice(d)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
      </div>
    </div>

    <div class="sec"><h2>Node (ESP32)</h2><span>{{ nodesList.length }}</span></div>
    <div v-if="!nodesList.length" class="empty">Belum ada node yang di-claim. Tekan tombol di bawah.</div>
    <div v-else class="s-card glass">
      <div
        v-for="n in nodesList"
        :key="n.id"
        class="s-dev"
        role="button"
        tabindex="0"
        @click="$router.push(`/nodes/${n.id}`)"
        @keydown.enter.prevent="$router.push(`/nodes/${n.id}`)"
      >
        <div class="dev-ic" :class="n.online ? 'on' : 'offline'" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="14" height="10" rx="2"/><path d="M9 17v2"/><path d="M15 17v2"/><path d="M9 12h6"/></svg>
        </div>
        <div class="nm" style="flex:1;min-width:0">
          <h3>{{ n.name }}</h3>
          <p>ID {{ n.id }}{{ n.fw ? ` · fw ${n.fw}` : '' }}</p>
        </div>
        <span class="pill" :class="n.online ? 'green' : 'red'" style="flex-shrink:0"><i></i>{{ n.online ? 'Online' : 'Offline' }}</span>
        <button class="icon-btn glass" type="button" style="width:36px;height:36px;flex-shrink:0" aria-label="Ubah nama node" @click.stop="openRenameNode(n)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
      </div>
    </div>
    <button class="btn-glass glass" type="button" style="margin-top:8px" @click="openClaim">+ Claim node</button>

    <BottomSheet v-model="sheetOpen" :title="sheetTitle" :subtitle="sheetSub">
      <div v-if="sheetType === 'tarif'" class="field">
        <label>Rp per kWh</label>
        <div class="field-box glass"><input v-model.number="draft" type="number" step="0.1" inputmode="decimal" /></div>
      </div>
      <div v-else-if="sheetType === 'target'" class="field">
        <label>Target (kWh)</label>
        <div class="field-box glass"><input v-model.number="draft" type="number" inputmode="numeric" /></div>
      </div>
      <div v-else-if="sheetType === 'tegangan'" class="field">
        <label>Tegangan (V), standar 220</label>
        <div class="field-box glass"><input v-model.number="draft" type="number" min="100" max="260" inputmode="numeric" /></div>
      </div>
      <div v-else-if="sheetType === 'rename-node' || sheetType === 'rename-device'" class="field">
        <label>Nama tampilan</label>
        <div class="field-box glass"><input v-model="draftName" type="text" maxlength="64" :placeholder="sheetType === 'rename-node' ? 'Contoh: ESP Taman' : 'Contoh: Lampu teras'" /></div>
        <p style="margin:6px 0 0;font-size:12px;color:var(--color-fg-muted)">
          {{ sheetType === 'rename-node' ? 'Hanya nama node (ESP). Perangkat di dalamnya tidak berubah.' : 'Hanya nama perangkat. Nama node tetap.' }}
        </p>
      </div>
      <div v-else-if="sheetType === 'claim'" class="field">
        <label>Node ID</label>
        <div class="field-box glass"><input v-model="claimNodeId" type="text" maxlength="32" placeholder="contoh: lampu1" /></div>
        <label style="margin-top:12px;display:block">PIN claim</label>
        <div class="field-box glass"><input v-model="claimPin" type="text" maxlength="32" placeholder="PIN dari firmware" inputmode="numeric" /></div>
        <p style="margin:6px 0 0;font-size:12px;color:var(--color-fg-muted)">PIN ada di config.h firmware (CLAIM_PIN). Node harus sudah pernah online.</p>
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
const voltage = ref(220);
const busy = ref(false);
const draftName = ref('');
const renameTarget = ref(null);
const claimNodeId = ref('');
const claimPin = ref('');

const devices = computed(() => {
  const out = [];
  for (const n of nodes.list) {
    const nodeLabel = n.name && n.name !== n.id ? n.name : n.id;
    const devs = n.devs?.length ? n.devs : [{ id: 'lampu', on: false }];
    for (const d of devs) {
      const deviceName =
        (d.name && d.name !== d.id ? d.name : null) ||
        d.id ||
        'Perangkat';
      out.push({
        key: `${n.id}:${d.id}`,
        nodeId: n.id,
        devId: d.id,
        name: deviceName,
        nodeLabel,
        online: Boolean(n.online),
      });
    }
  }
  return out;
});

const nodesList = computed(() =>
  nodes.list.map((n) => ({
    id: n.id,
    name: n.name && n.name !== n.id ? n.name : n.id,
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
  } else if (type === 'tegangan') {
    sheetTitle.value = 'Tegangan listrik';
    sheetSub.value = 'Dipakai untuk perkiraan arus';
    draft.value = voltage.value;
  }
  sheetOpen.value = true;
}

function openClaim() {
  sheetType.value = 'claim';
  sheetTitle.value = 'Claim node';
  sheetSub.value = 'Masukkan Node ID dan PIN dari firmware';
  claimNodeId.value = '';
  claimPin.value = '';
  sheetOpen.value = true;
}

function openRenameNode(n) {
  sheetType.value = 'rename-node';
  sheetTitle.value = 'Ubah nama node';
  sheetSub.value = `ID teknis: ${n.id}`;
  draftName.value = n.name && n.name !== n.id ? n.name : '';
  renameTarget.value = { type: 'node', id: n.id };
  sheetOpen.value = true;
}

function openRenameDevice(d) {
  sheetType.value = 'rename-device';
  sheetTitle.value = 'Ubah nama perangkat';
  sheetSub.value = `Node ${d.nodeId} · ID ${d.devId}`;
  draftName.value = d.name && d.name !== d.devId ? d.name : '';
  renameTarget.value = { type: 'device', nodeId: d.nodeId, devId: d.devId };
  sheetOpen.value = true;
}

async function saveSheet() {
  busy.value = true;
  try {
    if (sheetType.value === 'tarif') {
      tarif.value = Number(draft.value) || tarif.value;
      await api.saveSettings({ tariffPerKwh: tarif.value, monthlyTargetKwh: targetKwh.value });
      await session.refreshSettings();
    } else if (sheetType.value === 'target') {
      targetKwh.value = Number(draft.value) || targetKwh.value;
      await api.saveSettings({ tariffPerKwh: tarif.value, monthlyTargetKwh: targetKwh.value });
      await session.refreshSettings();
    } else if (sheetType.value === 'tegangan') {
      const v = Number(draft.value);
      if (!(v >= 100 && v <= 260)) throw new Error('Tegangan harus 100–260 V');
      await api.saveSettings({ tariffPerKwh: tarif.value, monthlyTargetKwh: targetKwh.value, voltage: v });
      voltage.value = v;
      await session.refreshSettings();
    } else if (sheetType.value === 'rename-node' && renameTarget.value) {
      const name = draftName.value.trim();
      if (!name) return;
      await nodes.renameNode(renameTarget.value.id, name);
    } else if (sheetType.value === 'rename-device' && renameTarget.value) {
      const name = draftName.value.trim();
      if (!name) return;
      await nodes.renameDevice(renameTarget.value.nodeId, renameTarget.value.devId, name);
    } else if (sheetType.value === 'claim') {
      const nid = claimNodeId.value.trim();
      const pin = claimPin.value.trim();
      if (!nid || !pin) throw new Error('Node ID dan PIN wajib');
      await api.claimNode(nid, pin);
      await nodes.fetchAll();
    }
    sheetOpen.value = false;
  } catch (e) {
    const msg = e.data?.err === 'already_claimed' ? 'Node sudah di-claim orang lain'
      : e.data?.err === 'bad_pin' ? 'PIN salah'
      : e.data?.err === 'node_not_seen' ? 'Node belum pernah online'
      : e.message || 'Gagal';
    alert(msg);
  } finally {
    busy.value = false;
  }
}

onMounted(async () => {
  await nodes.fetchAll();
  await session.refreshSettings();
  if (session.settings) {
    tarif.value = session.settings.tariffPerKwh || tarif.value;
    targetKwh.value = session.settings.monthlyTargetKwh || targetKwh.value;
    voltage.value = session.settings.voltage || 220;
  }
});
</script>
