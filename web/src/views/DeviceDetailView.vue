<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Kembali" @click="$router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div class="who-text"><small>{{ nodeId }}</small><strong>Pengaturan</strong></div>
      </div>
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Ubah nama perangkat" @click="openRename">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
        <button class="icon-btn glass" type="button" aria-label="Refresh" @click="refresh">
          <svg :class="{ 'refresh-spin': refreshing }" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>
        </button>
      </div>
    </header>

    <section class="hero glass" :class="{ on: device.on, offline: !device.online }">
      <div class="row">
        <span class="label">Status</span>
        <span class="pill" :class="device.online ? (device.on ? 'green' : 'gray') : 'red'"><i></i>{{ device.online ? (device.on ? 'Nyala' : 'Mati') : 'Offline' }}</span>
      </div>
      <div class="row" style="margin-top:18px;align-items:center;gap:12px">
        <div class="dev-ic" style="width:56px;height:56px;flex-shrink:0" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
        </div>
        <div style="flex:1;min-width:0">
          <strong style="display:block;font-size:18px;font-weight:700;letter-spacing:-0.02em;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">{{ displayName }}</strong>
          <span style="display:block;margin-top:2px;font-size:12px;color:var(--color-fg-muted)">{{ device.online ? (bypass ? 'Mode bypass' : 'Mode otomatis') : 'Tidak terhubung' }} · node {{ nodeId }}</span>
        </div>
        <div class="switch" style="margin-left:auto;flex-shrink:0" :class="{ on: device.on }">
          <button class="track" type="button" role="switch" :class="{ on: device.on }" :aria-checked="device.on" :disabled="!device.online || busy" @click="toggle"><i></i></button>
        </div>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat"><span>Daya</span><b>{{ ratedWatt }} <small>W</small></b></div>
        <div class="stat"><span>Mode</span><b>{{ bypass ? 'Bypass' : 'Auto' }}</b></div>
        <div class="stat"><span>Intensitas</span><b>{{ brightness }}%</b></div>
      </div>
      <div class="stats" style="margin-top:10px">
        <div class="stat"><span>Waktu nyala</span><b>{{ onTimeLabel }}</b></div>
        <div class="stat"><span>Fade</span><b>{{ fadeMs === 0 ? 'Langsung' : fadeMs + ' ms' }}</b></div>
      </div>
    </section>

    <div class="sec"><h2>Mode</h2></div>
    <div class="s-card glass">
      <div class="s-row">
        <span class="s-label">Bypass sensor</span>
        <div class="switch" :class="{ on: bypass }">
          <button class="track" type="button" role="switch" :class="{ on: bypass }" :aria-checked="bypass" :disabled="!device.online || busy" @click="toggleBypass"><i></i></button>
        </div>
      </div>
    </div>

    <div class="sec"><h2>Cahaya</h2></div>
    <div class="s-card glass" style="padding:14px 16px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span>Kecerahan</span>
        <strong>{{ brightness }}%</strong>
      </div>
      <input type="range" min="0" max="100" v-model.number="brightness" @input="markDirty" style="width:100%" />
      <div class="s-row" style="padding:14px 0 0;min-height:auto">
        <span class="s-label">Fade nyala/mati</span>
        <div class="switch" :class="{ on: fadeEnabled }">
          <button class="track" type="button" role="switch" :class="{ on: fadeEnabled }" :aria-checked="fadeEnabled" @click="fadeEnabled = !fadeEnabled; markDirty()"><i></i></button>
        </div>
      </div>
      <div v-if="fadeEnabled" style="margin-top:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <span class="s-label">Durasi fade</span>
          <span style="font-size:13px">{{ fadeMs }} ms</span>
        </div>
        <input type="range" min="100" max="5000" step="100" v-model.number="fadeMs" @input="markDirty" style="width:100%" />
      </div>
    </div>

    <div class="sec"><h2>Estimasi listrik</h2></div>
    <div class="s-card glass">
      <button class="s-row" type="button" @click="openWatt">
        <span class="s-label">Daya perangkat</span>
        <span class="s-value">{{ ratedWatt }} W</span>
      </button>
      <button class="s-row" type="button" @click="openHold">
        <span class="s-label">Tahan setelah gerak</span>
        <span class="s-value">{{ holdS }} dtk</span>
      </button>
    </div>

    <div class="sec">
      <h2>Jadwal</h2>
      <span>{{ schedules.filter(s => s.enabled).length }}/{{ schedules.length }} aktif</span>
    </div>
    <div class="s-card glass">
      <div v-for="(s, i) in schedules" :key="s.id" class="s-row" style="flex-wrap:wrap;gap:8px">
        <button type="button" class="s-label" style="background:none;border:0;color:inherit;padding:0;text-align:left;flex:1" @click="editSchedule(i)">
          Jadwal {{ i + 1 }} · {{ s.on }}–{{ s.off }}
        </button>
        <div class="switch" :class="{ on: s.enabled }">
          <button class="track" type="button" role="switch" :class="{ on: s.enabled }" :aria-checked="s.enabled" @click="toggleSched(i)"><i></i></button>
        </div>
        <button v-if="schedules.length > 1" type="button" class="icon-btn glass" style="width:36px;height:36px" aria-label="Hapus" @click="removeSched(i)">×</button>
      </div>
    </div>
    <button class="btn-glass glass" type="button" style="margin-top:-4px" :disabled="schedules.length >= 6" @click="addSched">+ Tambah jadwal</button>
    <button class="btn-primary" type="button" style="margin-top:12px" :disabled="busy || !device.online" @click="saveConfig">
      {{ busy ? 'Menyimpan…' : 'Simpan ke node' }}
    </button>
    <p v-if="msg" style="text-align:center;font-size:13px;color:var(--color-fg-muted)">{{ msg }}</p>

    <BottomSheet v-model="sheetOpen" :title="sheetTitle" :subtitle="sheetSub">
      <template v-if="sheetType === 'watt'">
        <div class="field"><label>Watt (estimasi)</label><div class="field-box glass"><input v-model.number="draftNum" type="number" min="1" max="5000" step="0.1" /></div></div>
      </template>
      <template v-else-if="sheetType === 'hold'">
        <div class="field"><label>Detik tahan setelah gerakan</label><div class="field-box glass"><input v-model.number="draftNum" type="number" min="5" max="3600" /></div></div>
      </template>
      <template v-else-if="sheetType === 'sched'">
        <div class="field"><label>Mulai</label><div class="field-box glass"><input v-model="draftOn" type="time" /></div></div>
        <div class="field"><label>Selesai</label><div class="field-box glass"><input v-model="draftOff" type="time" /></div></div>
      </template>
      <template v-else-if="sheetType === 'rename'">
        <div class="field"><label>Nama perangkat</label><div class="field-box glass"><input v-model="draftName" type="text" maxlength="64" placeholder="Contoh: Lampu teras" /></div></div>
        <p style="margin:0;font-size:12px;color:var(--color-fg-muted)">Hanya nama perangkat. Nama node ({{ nodeId }}) tidak berubah.</p>
      </template>
      <template #actions>
        <button class="btn-primary" type="button" :disabled="busy" @click="applySheet">{{ sheetType === 'rename' ? (busy ? 'Menyimpan…' : 'Simpan') : 'OK' }}</button>
        <button class="btn-glass glass" type="button" @click="sheetOpen = false">Batal</button>
      </template>
    </BottomSheet>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import BottomSheet from '../components/ui/BottomSheet.vue';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const route = useRoute();
const session = useSessionStore();
const nodes = useNodesStore();

const busy = ref(false);
const refreshing = ref(false);
const msg = ref('');
const dirty = ref(false);
const bypass = ref(false);
const ratedWatt = ref(12);
const holdS = ref(60);
const brightness = ref(100);
const fadeMs = ref(800);
const fadeEnabled = ref(true);
const schedules = ref([{ id: 's1', on: '18:00', off: '06:00', enabled: true }]);
const editIdx = ref(0);
const sheetOpen = ref(false);
const sheetType = ref('');
const sheetTitle = ref('');
const sheetSub = ref('');
const draftNum = ref(0);
const draftOn = ref('18:00');
const draftOff = ref('06:00');
const draftName = ref('');

const nodeId = computed(() => String(route.params.nodeId || ''));
const liveNode = computed(() => nodes.list.find((x) => x.id === nodeId.value));

/** Nama yang ditampilkan = nama perangkat, bukan nama node */
const displayName = computed(() => {
  const n = liveNode.value;
  if (!n) return nodeId.value || 'Perangkat';
  const d = n.devs?.[0];
  if (d?.name && d.name !== d.id) return d.name;
  if (d?.id) return d.id;
  return n.name && n.name !== n.id ? n.name : n.id;
});

const device = computed(() => {
  const n = liveNode.value;
  if (n) {
    const d = n.devs?.[0] || { on: false };
    return {
      name: (d.name && d.name !== d.id ? d.name : null) || d.id || 'lampu',
      on: Boolean(d.on),
      online: Boolean(n.online),
      mode: n.mode || 'auto',
      motion: Boolean(d.motion),
      fw: n.fw || '—',
      devId: d.id || 'lampu',
      onS: Number(d.on_s || d.onS || 0),
      bri: Number(d.bri || 0),
    };
  }
  return { name: nodeId.value || 'Perangkat', on: false, online: false, mode: 'auto', motion: false, fw: '—', devId: 'lampu', onS: 0, bri: 0 };
});

const onTimeLabel = computed(() => {
  const s = device.value.onS || 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}j ${m}m` : `${m} mnt`;
});

function markDirty() {
  dirty.value = true;
}

function applyConfigFromNode(n) {
  if (!n) return;
  bypass.value = n.mode === 'manual';
  const cfg = n.config || {};
  if (typeof cfg.hold === 'number') holdS.value = cfg.hold;
  if (typeof cfg.watt === 'number') ratedWatt.value = cfg.watt;
  if (typeof cfg.brightness === 'number') brightness.value = cfg.brightness;
  if (typeof cfg.fadeMs === 'number') {
    fadeMs.value = cfg.fadeMs > 0 ? cfg.fadeMs : 800;
    fadeEnabled.value = cfg.fadeMs > 0;
  }
  if (Array.isArray(cfg.schedules) && cfg.schedules.length) {
    schedules.value = cfg.schedules.map((s, i) => ({
      id: s.id || `s${i + 1}`,
      on: s.on || '18:00',
      off: s.off || '06:00',
      enabled: s.enabled !== false && s.en !== 0 && s.en !== false,
    }));
  } else if (cfg.sched?.on && cfg.sched?.off) {
    schedules.value = [{ id: 's1', on: cfg.sched.on, off: cfg.sched.off, enabled: true }];
  }
}

watch(
  liveNode,
  (n) => {
    if (!n) return;
    if (dirty.value) {
      bypass.value = n.mode === 'manual';
      return;
    }
    applyConfigFromNode(n);
  },
  { immediate: true, deep: true },
);

onMounted(() => { nodes.fetchAll(); });

async function refresh() {
  refreshing.value = true;
  dirty.value = false;
  try {
    await session.refreshHealth();
    await nodes.fetchAll();
    applyConfigFromNode(liveNode.value);
  } finally {
    setTimeout(() => { refreshing.value = false; }, 400);
  }
}
async function toggle() { await setOn(!device.value.on); }
async function setOn(on) {
  if (!device.value.online) return;
  busy.value = true; msg.value = '';
  try { await nodes.toggleDevice(nodeId.value, device.value.devId, on); bypass.value = true; }
  catch (e) { msg.value = e.message || 'Gagal'; }
  finally { busy.value = false; }
}
async function toggleBypass() {
  if (!device.value.online) return;
  busy.value = true; msg.value = '';
  try {
    if (bypass.value) {
      await nodes.sendCmd(nodeId.value, { dev: device.value.devId, action: 'auto' });
      bypass.value = false;
    } else {
      await nodes.sendCmd(nodeId.value, { dev: device.value.devId, action: 'set', on: Boolean(device.value.on) });
      bypass.value = true;
    }
  } catch (e) { msg.value = e.message || 'Gagal'; }
  finally { busy.value = false; }
}
function toggleSched(i) {
  schedules.value[i].enabled = !schedules.value[i].enabled;
  markDirty();
}
function addSched() {
  if (schedules.value.length >= 6) return;
  schedules.value = [
    ...schedules.value,
    { id: `s${Date.now().toString(36)}`, on: '18:00', off: '22:00', enabled: true },
  ];
  markDirty();
  msg.value = 'Jadwal ditambah — tekan Simpan ke node';
}
function removeSched(i) {
  if (schedules.value.length <= 1) return;
  schedules.value = schedules.value.filter((_, idx) => idx !== i);
  markDirty();
}
function openWatt() { sheetType.value = 'watt'; sheetTitle.value = 'Daya perangkat'; sheetSub.value = 'Untuk estimasi kWh'; draftNum.value = ratedWatt.value; sheetOpen.value = true; }
function openHold() { sheetType.value = 'hold'; sheetTitle.value = 'Tahan gerakan'; sheetSub.value = 'Detik setelah PIR'; draftNum.value = holdS.value; sheetOpen.value = true; }
function editSchedule(i) {
  editIdx.value = i;
  sheetType.value = 'sched';
  sheetTitle.value = `Jadwal ${i + 1}`;
  sheetSub.value = 'Waktu WIB';
  draftOn.value = schedules.value[i].on;
  draftOff.value = schedules.value[i].off;
  sheetOpen.value = true;
}
function openRename() {
  sheetType.value = 'rename';
  sheetTitle.value = 'Ubah nama perangkat';
  sheetSub.value = `ID perangkat: ${device.value.devId}`;
  draftName.value = displayName.value === device.value.devId ? '' : displayName.value;
  sheetOpen.value = true;
}
async function applySheet() {
  if (sheetType.value === 'watt') {
    ratedWatt.value = Math.max(0.1, Number(draftNum.value) || 12);
    markDirty();
  } else if (sheetType.value === 'hold') {
    holdS.value = Math.min(3600, Math.max(5, Number(draftNum.value) || 60));
    markDirty();
  } else if (sheetType.value === 'sched') {
    const next = schedules.value.map((s, i) =>
      i === editIdx.value
        ? { ...s, on: draftOn.value || '18:00', off: draftOff.value || '06:00' }
        : s,
    );
    schedules.value = next;
    markDirty();
  } else if (sheetType.value === 'rename') {
    const name = draftName.value.trim();
    if (!name) return;
    busy.value = true;
    try {
      // Hanya rename perangkat — jangan ikut rename node
      await nodes.renameDevice(nodeId.value, device.value.devId || 'lampu', name);
    } catch (e) {
      msg.value = e.message || 'Gagal rename';
    } finally {
      busy.value = false;
    }
  }
  sheetOpen.value = false;
}
async function saveConfig() {
  if (!device.value.online) { msg.value = 'Node offline'; return; }
  busy.value = true; msg.value = '';
  const payload = {
    hold: holdS.value,
    watt: ratedWatt.value,
    brightness: Math.min(100, Math.max(0, Number(brightness.value) || 0)),
    fadeMs: fadeEnabled.value ? Math.min(10000, Math.max(0, Number(fadeMs.value) || 0)) : 0,
    schedules: schedules.value.map((s) => ({
      id: s.id,
      on: s.on,
      off: s.off,
      enabled: Boolean(s.enabled),
    })),
  };
  try {
    const res = await nodes.saveConfig(nodeId.value, payload);
    dirty.value = false;
    if (res?.config) applyConfigFromNode({ ...liveNode.value, config: res.config, mode: liveNode.value?.mode });
    msg.value = 'Config tersimpan ke node';
  } catch (e) {
    msg.value = e.message || 'Gagal simpan';
  } finally {
    busy.value = false;
  }
}
</script>
