<template>
  <div class="page">
    <PageHeader
      :title="node?.id || 'Perangkat'"
      :subtitle="node?.online ? 'online' : 'offline'"
      back
      @refresh="reload"
    />

    <div v-if="!node" class="glass empty">Node tidak ditemukan</div>
    <template v-else>
      <section class="hero">
        <div class="label">Mode</div>
        <div class="value" style="font-size:28px">{{ node.mode || '—' }}</div>
        <div class="soft" style="font-size:13px">fw {{ node.fw || '—' }} · rssi {{ node.rssi ?? '—' }}</div>
        <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
          <button class="btn-ghost" @click="setAuto">Mode auto</button>
        </div>
      </section>

      <div class="section-title"><span>Devices</span></div>
      <div class="list-card">
        <div v-for="d in (node.devs || [])" :key="d.id" class="list-row" style="cursor:default">
          <div>
            <div style="font-weight:600">{{ d.id }}</div>
            <div class="muted" style="font-size:12px">{{ d.on ? 'on' : 'off' }}{{ d.motion ? ' · motion' : '' }}</div>
          </div>
          <ToggleSwitch :model-value="Boolean(d.on)" @update:model-value="(v) => toggle(d.id, v)" />
        </div>
        <div v-if="!(node.devs || []).length" class="empty">Tidak ada devs di telemetri</div>
      </div>

      <div class="section-title"><span>Jadwal (config)</span></div>
      <div class="list-card" style="padding:16px;display:grid;gap:10px">
        <label class="muted" style="font-size:12px">Nyala (HH:MM)</label>
        <input v-model="schedOn" class="field" placeholder="18:00" />
        <label class="muted" style="font-size:12px">Mati (HH:MM)</label>
        <input v-model="schedOff" class="field" placeholder="06:00" />
        <label class="muted" style="font-size:12px">Hold detik</label>
        <input v-model.number="hold" class="field" type="number" min="5" max="3600" />
        <button class="btn-primary" :disabled="saving" @click="saveConfig">{{ saving ? 'Menyimpan…' : 'Simpan config' }}</button>
        <p v-if="msg" class="muted" style="font-size:12px">{{ msg }}</p>
      </div>

      <div class="section-title"><span>Perintah terakhir</span></div>
      <div class="list-card">
        <div v-for="c in (node.cmds || [])" :key="c.id" class="list-row" style="cursor:default">
          <div>
            <div style="font-weight:600">{{ c.action }} {{ c.dev }}</div>
            <div class="muted" style="font-size:12px">{{ c.state }} · {{ c.id }}</div>
          </div>
        </div>
        <div v-if="!(node.cmds || []).length" class="empty">Belum ada perintah</div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import PageHeader from '../components/layout/PageHeader.vue';
import ToggleSwitch from '../components/ui/ToggleSwitch.vue';
import { useNodesStore } from '../stores/nodes.js';
import { api } from '../api/client.js';

const route = useRoute();
const nodes = useNodesStore();
const saving = ref(false);
const msg = ref('');
const schedOn = ref('18:00');
const schedOff = ref('06:00');
const hold = ref(60);

const node = computed(() => nodes.byId(route.params.nodeId));

watch(node, (n) => {
  if (!n?.config) return;
  if (n.config.sched?.on) schedOn.value = n.config.sched.on;
  if (n.config.sched?.off) schedOff.value = n.config.sched.off;
  if (n.config.hold) hold.value = n.config.hold;
}, { immediate: true });

async function reload() {
  await nodes.fetchAll();
}
async function toggle(devId, on) {
  try {
    await nodes.toggleDevice(route.params.nodeId, devId, on);
  } catch (e) {
    alert(e.message);
  }
}
async function setAuto() {
  const dev = node.value?.devs?.[0]?.id || 'lampu';
  try {
    await nodes.sendCmd(route.params.nodeId, { dev, action: 'auto' });
  } catch (e) {
    alert(e.message);
  }
}
async function saveConfig() {
  saving.value = true;
  msg.value = '';
  try {
    await api.config(route.params.nodeId, {
      sched: { on: schedOn.value, off: schedOff.value },
      hold: Number(hold.value) || 60,
    });
    msg.value = 'Config dipublish (retained).';
    await nodes.fetchAll();
  } catch (e) {
    msg.value = e.message;
  } finally {
    saving.value = false;
  }
}
</script>
