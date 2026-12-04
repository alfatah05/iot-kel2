<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Profil" @click="$router.push('/profile')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
        </button>
        <div class="who-text">
          <small>Detail penggunaan</small>
          <strong>Usage</strong>
        </div>
      </div>
    </header>

    <div class="seg glass" role="tablist">
      <button v-for="p in periods" :key="p.id" type="button" :class="{ active: period === p.id }" @click="setPeriod(p.id)">{{ p.label }}</button>
    </div>

    <section class="hero glass">
      <div class="row">
        <span class="label">{{ label }}</span>
        <span class="pill gray"><i></i>{{ source }}</span>
      </div>
      <div class="big" style="margin-top:14px"><b>{{ totalLabel }}</b><span>kWh</span></div>
      <div class="sub">{{ cost }}</div>
      <div v-if="bars.length" class="bars" aria-hidden="true">
        <div v-for="(h, i) in bars" :key="i" :style="{ height: Math.max(h, 4) + '%' }"></div>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat"><span>Perangkat</span><b>{{ devices.length }}</b></div>
        <div class="stat"><span>Periode</span><b>{{ period }}</b></div>
        <div class="stat"><span>Sumber</span><b>{{ source }}</b></div>
      </div>
    </section>

    <div class="sec"><h2>Per perangkat</h2><span>Dari database / live</span></div>
    <div v-if="loading" class="empty">Memuat…</div>
    <div v-else-if="!devices.length" class="empty">Belum ada data usage. Nyalakan ESP agar telemetri masuk DB.</div>
    <div v-else class="ulist">
      <article v-for="row in devices" :key="row.nodeId + row.devId" class="ucard glass">
        <div class="ucard-top">
          <div class="dev-ic" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>
          </div>
          <div class="nm">
            <h3>{{ row.name }}</h3>
            <p>{{ row.room }}</p>
          </div>
          <div class="val">
            <b>{{ row.kwh }} <small>kWh</small></b>
            <span>{{ row.cost }}</span>
          </div>
        </div>
        <div class="ubar">
          <div class="progress"><div :style="{ width: (row.pct || 0) + '%' }"></div></div>
          <span>{{ row.pct || 0 }}%</span>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { api } from '../api/client.js';

const period = ref('day');
const periods = [
  { id: 'day', label: 'Hari ini' },
  { id: 'week', label: '7 hari' },
  { id: 'month', label: '30 hari' },
];
const loading = ref(false);
const data = ref(null);

const label = computed(() =>
  period.value === 'day' ? 'Total hari ini' : period.value === 'week' ? 'Total 7 hari' : 'Total 30 hari',
);
const source = computed(() => data.value?.source || '—');
const totalLabel = computed(() => data.value?.totalKwhLabel || fmt(data.value?.totalKwh) || '0');
const cost = computed(() => data.value?.totalCost || 'Est. —');
const bars = computed(() => data.value?.bars || []);
const devices = computed(() => data.value?.devices || []);

function fmt(n) {
  if (n == null) return '0';
  return Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

async function load() {
  loading.value = true;
  try {
    data.value = await api.usage(period.value);
  } catch (e) {
    data.value = { source: 'error', totalKwh: 0, totalCost: e.message, bars: [], devices: [] };
  } finally {
    loading.value = false;
  }
}

function setPeriod(id) {
  period.value = id;
  load();
}

onMounted(load);
</script>
