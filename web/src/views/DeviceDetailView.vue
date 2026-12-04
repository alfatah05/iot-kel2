<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Kembali" @click="$router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div class="who-text"><small>{{ nodeId }}</small><strong>{{ device.name }}</strong></div>
      </div>
      <div class="header-actions">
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
      <div class="row" style="margin-top:18px;align-items:center">
        <div class="dev-ic" style="width:56px;height:56px" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
        </div>
        <div class="switch" style="margin-left:auto">
          <button class="track" type="button" role="switch" :aria-checked="device.on" :disabled="!device.online || busy" @click="toggle"><i></i></button>
        </div>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat"><span>Daya</span><b>{{ ratedWatt }} <small>W</small></b></div>
        <div class="stat"><span>Mode</span><b>{{ bypass ? 'Bypass' : 'Auto' }}</b></div>
        <div class="stat"><span>Gerak</span><b>{{ device.motion ? 'Ya' : 'Tidak' }}</b></div>
      </div>
      <div class="stats" style="margin-top:10px">
        <div class="stat"><span>Waktu nyala</span><b>{{ onTimeLabel }}</b></div>
        <div class="stat"><span>Est. sesi</span><b>{{ sessionKwh }} <small>kWh</small></b></div>
      </div>
    </section>

    <div class="sec"><h2>Mode</h2></div>
    <div class="s-card glass">
      <div class="s-row">
        <span class="s-label">Bypass sensor</span>
        <div class="switch">
          <button class="track" type="button" role="switch" :aria-checked="bypass" :disabled="!device.online || busy" @click="toggleBypass"><i></i></button>
        </div>
      </div>
      <p style="margin:0 16px 12px;font-size:12px;color:var(--color-fg-muted)">
        Aktif = abaikan PIR & jadwal; relay mengikuti toggle (nyala/mati terus).
        Nonaktif = otomatis (jadwal + gerakan).
      </p>
      <button class="s-row" type="button" :disabled="!device.online || busy" @click="setOn(true)"><span class="s-label">Paksa nyala</span><span class="s-value">ON</span></button>
      <button class="s-row" type="button" :disabled="!device.online || busy" @click="setOn(false)"><span class="s-label">Paksa mati</span><span class="s-value">OFF</span></button>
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
        <div class="switch">
          <button class="track" type="button" role="switch" :aria-checked="s.enabled" @click="toggleSched(i)"><i></i></button>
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
      <template #actions>
        <button class="btn-primary" type="button" @click="applySheet">OK</button>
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
const bypass = ref(false);
const ratedWatt = ref(12);
const holdS = ref(60);
const schedules = ref([{ id: 's1', on: '18:00', off: '06:00', enabled: true }]);
const editIdx = ref(0);
const sheetOpen = ref(false);
const sheetType = ref('');
const sheetTitle = ref('');
const sheetSub = ref('');
const draftNum = ref(0);
const draftOn = ref('18:00');
const draftOff = ref('06:00');

const nodeId = computed(() => String(route.params.nodeId || ''));
const liveNode = computed(() => nodes.list.find((x) => x.id === nodeId.value));

const device = computed(() => {
  const n = liveNode.value;
  if (n) {
    const d = n.devs?.[0] || { on: false };
    return {
      name: n.id,
      on: Boolean(d.on),
      online: Boolean(n.online),
      mode: n.mode || 'auto',
      motion: Boolean(d.motion),
      fw: n.fw || '—',
      devId: d.id || 'lampu',
      onS: Number(d.on_s || d.onS || 0),
    };
  }
  return { name: nodeId.value || 'Perangkat', on: false, online: false, mode: 'auto', motion: false, fw: '—', devId: 'lampu', onS: 0 };
});

const onTimeLabel = computed(() => {
  const s = device.value.onS || 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}j ${m}m` : `${m} mnt`;
});

const sessionKwh = computed(() => {
  const kwh = ((device.value.onS || 0) * ratedWatt.value) / 3600000;
  return kwh.toLocaleString('id-ID', { maximumFractionDigits: 3 });
});

watch(liveNode, (n) => {
  if (!n) return;
  bypass.value = n.mode === 'manual';
  const cfg = n.config || {};
  if (typeof cfg.hold === 'number') holdS.value = cfg.hold;
  if (typeof cfg.watt === 'number') ratedWatt.value = cfg.watt;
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
}, { immediate: true, deep: true });

onMounted(() => { nodes.fetchAll(); });

async function refresh() {
  refreshing.value = true;
  try { await session.refreshHealth(); await nodes.fetchAll(); }
  finally { setTimeout(() => { refreshing.value = false; }, 400); }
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
function toggleSched(i) { schedules.value[i].enabled = !schedules.value[i].enabled; }
function addSched() {
  if (schedules.value.length >= 6) return;
  schedules.value.push({ id: `s${Date.now().toString(36)}`, on: '18:00', off: '22:00', enabled: true });
}
function removeSched(i) { if (schedules.value.length > 1) schedules.value.splice(i, 1); }
function openWatt() { sheetType.value = 'watt'; sheetTitle.value = 'Daya perangkat'; sheetSub.value = 'Untuk estimasi kWh'; draftNum.value = ratedWatt.value; sheetOpen.value = true; }
function openHold() { sheetType.value = 'hold'; sheetTitle.value = 'Tahan gerakan'; sheetSub.value = 'Detik setelah PIR'; draftNum.value = holdS.value; sheetOpen.value = true; }
function editSchedule(i) { editIdx.value = i; sheetType.value = 'sched'; sheetTitle.value = `Jadwal ${i + 1}`; sheetSub.value = 'Waktu WIB'; draftOn.value = schedules.value[i].on; draftOff.value = schedules.value[i].off; sheetOpen.value = true; }
function applySheet() {
  if (sheetType.value === 'watt') ratedWatt.value = Math.max(0.1, Number(draftNum.value) || 12);
  else if (sheetType.value === 'hold') holdS.value = Math.min(3600, Math.max(5, Number(draftNum.value) || 60));
  else if (sheetType.value === 'sched') {
    schedules.value[editIdx.value].on = draftOn.value || '18:00';
    schedules.value[editIdx.value].off = draftOff.value || '06:00';
  }
  sheetOpen.value = false;
}
async function saveConfig() {
  if (!device.value.online) { msg.value = 'Node offline'; return; }
  busy.value = true; msg.value = '';
  try {
    await nodes.saveConfig(nodeId.value, {
      hold: holdS.value,
      watt: ratedWatt.value,
      schedules: schedules.value.map((s) => ({ id: s.id, on: s.on, off: s.off, enabled: Boolean(s.enabled) })),
    });
    msg.value = 'Config terkirim ke node';
    await nodes.fetchAll();
  } catch (e) { msg.value = e.message || 'Gagal simpan'; }
  finally { busy.value = false; }
}
</script>
