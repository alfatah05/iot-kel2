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
      <div class="header-actions">
        <button class="icon-btn glass" type="button" aria-label="Notifikasi" @click="$router.push('/notifications')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
        </button>
      </div>
    </header>

    <div class="seg glass" role="tablist" aria-label="Periode">
      <button
        v-for="p in periods"
        :key="p.id"
        type="button"
        role="tab"
        :class="{ active: period === p.id }"
        :aria-selected="period === p.id"
        @click="setPeriod(p.id)"
      >{{ p.label }}</button>
    </div>

    <section class="hero glass" aria-label="Total penggunaan listrik">
      <div class="row">
        <span class="label">{{ current.label }}</span>
        <span class="delta" :class="{ up: current.up }">{{ current.delta }}</span>
      </div>
      <div class="big" style="margin-top:14px"><b>{{ current.total }}</b><span>kWh</span></div>
      <div class="sub">{{ current.cost }}</div>
      <div class="bars" aria-hidden="true">
        <div
          v-for="(h, i) in current.bars"
          :key="i"
          :class="{ now: i === current.nowIdx }"
          :style="{ height: h + '%' }"
        ></div>
      </div>
      <div class="axis">
        <span v-for="(a, i) in current.axis" :key="i">{{ a }}</span>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat">
          <span>Terpantau</span>
          <b>{{ current.s1 }} <small>kWh</small></b>
        </div>
        <div class="stat">
          <span>Beban lain</span>
          <b>{{ current.s2 }} <small>kWh</small></b>
        </div>
        <div class="stat">
          <span>{{ current.s3l }}</span>
          <b>{{ current.s3 }} <small>kWh</small></b>
        </div>
      </div>
    </section>

    <div class="sec"><h2>Per perangkat</h2><span>Terbesar dulu</span></div>
    <div class="ulist">
      <article v-for="row in usageRows" :key="row.name" class="ucard glass">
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
          <div class="progress"><div :style="{ width: row.pct + '%' }"></div></div>
          <span>{{ row.pct }}%</span>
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
const live = ref(null);

const design = {
  day: {
    label: 'Total hari ini',
    total: '8,4',
    cost: 'Lebih hemat dari periode sebelumnya · Est. Rp 12.136',
    delta: '↓ 12%',
    up: false,
    bars: [10, 14, 12, 8, 6, 8, 18, 30, 45, 55, 60, 52, 48, 50, 58, 62, 70, 65, 50, 35, 25, 18, 14, 10],
    nowIdx: new Date().getHours(),
    axis: ['00', '06', '12', '18', '24'],
    s1: '6,1',
    s2: '2,3',
    s3l: 'Rata-rata/jam',
    s3: '0,35',
  },
  week: {
    label: 'Total 7 hari',
    total: '54,2',
    cost: 'Lebih hemat dari periode sebelumnya · Est. Rp 78.290',
    delta: '↓ 5%',
    up: false,
    bars: [40, 55, 48, 62, 58, 70, 65],
    nowIdx: 6,
    axis: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
    s1: '41',
    s2: '13,2',
    s3l: 'Rata-rata/hari',
    s3: '7,7',
  },
  month: {
    label: 'Total 30 hari',
    total: '214',
    cost: 'Sedikit naik dari periode sebelumnya · Est. Rp 309.000',
    delta: '↑ 3%',
    up: true,
    bars: [45, 50, 48, 55, 52, 60, 58, 62, 55, 50, 48, 52, 58, 65, 60, 55, 50, 48, 52, 58, 62, 68, 70, 65, 60, 55, 50, 48, 52, 58],
    nowIdx: 29,
    axis: ['1', '8', '15', '22', '30'],
    s1: '168',
    s2: '46',
    s3l: 'Rata-rata/hari',
    s3: '7,1',
  },
};

const designRows = [
  { name: 'Lampu Teras', room: 'Teras', kwh: '2,8', cost: 'Rp 4.045', pct: 33 },
  { name: 'Lampu Dapur', room: 'Dapur', kwh: '1,9', cost: 'Rp 2.745', pct: 23 },
  { name: 'Smart Plug TV', room: 'Ruang tamu', kwh: '1,4', cost: 'Rp 2.022', pct: 17 },
  { name: 'Lampu Taman', room: 'Taman', kwh: '1,1', cost: 'Rp 1.589', pct: 13 },
  { name: 'Lainnya', room: 'Campuran', kwh: '1,2', cost: 'Rp 1.733', pct: 14 },
];

const hasLive = computed(() => live.value?.source === 'db' && Number(live.value?.totalKwh) > 0);

const current = computed(() => {
  if (hasLive.value) {
    const d = live.value;
    const bars = Array.isArray(d.bars) && d.bars.length ? d.bars.map((h) => Math.max(4, Number(h) || 0)) : design[period.value].bars;
    const unit = period.value === 'day' ? 'jam' : 'hari';
    return {
      label: design[period.value].label,
      total: d.totalKwhLabel || String(d.totalKwh ?? 0),
      cost: `Est. ${d.totalCost || '—'}`,
      delta: 'Live',
      up: false,
      bars,
      nowIdx: period.value === 'day' ? new Date().getHours() : bars.length - 1,
      axis: design[period.value].axis,
      s1: String(d.totalKwhLabel || d.totalKwh || 0),
      s2: '0',
      s3l: `Rata-rata/${unit}`,
      s3: '—',
    };
  }
  return design[period.value];
});

const usageRows = computed(() => {
  if (hasLive.value && live.value.devices?.length) {
    return live.value.devices.map((r) => ({
      name: r.name || r.devId,
      room: r.room || r.nodeId,
      kwh: r.kwh,
      cost: r.cost,
      pct: r.pct || 0,
    }));
  }
  return designRows;
});

async function load() {
  try {
    live.value = await api.usage(period.value);
  } catch {
    live.value = null;
  }
}

function setPeriod(id) {
  period.value = id;
  load();
}

onMounted(load);
</script>
