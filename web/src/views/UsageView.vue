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
        <span class="delta">{{ live?.source === 'db' ? 'Live' : 'Menunggu data' }}</span>
      </div>
      <div class="big" style="margin-top:14px"><b>{{ current.total }}</b><span>kWh</span></div>
      <div class="sub">{{ current.cost }}</div>
      <div class="bars" aria-hidden="true">
        <div
          v-for="(h, i) in current.bars"
          :key="i"
          :class="{ now: i === current.nowIdx }"
          :style="{ height: Math.max(4, h) + '%' }"
        ></div>
      </div>
      <div class="axis">
        <span v-for="(a, i) in current.axis" :key="i">{{ a }}</span>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat">
          <span>Total</span>
          <b>{{ current.total }} <small>kWh</small></b>
        </div>
        <div class="stat">
          <span>{{ current.s3l }}</span>
          <b>{{ current.s3 }} <small>kWh</small></b>
        </div>
      </div>
    </section>

    <div class="sec"><h2>Per perangkat</h2><span>{{ usageRows.length }} perangkat</span></div>
    <div v-if="!usageRows.length" class="empty">Belum ada data penggunaan. Nyalakan perangkat agar tercatat.</div>
    <div v-else class="ulist">
      <article v-for="row in usageRows" :key="row.name + row.room" class="ucard glass">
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

function fmtKwh(n) {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  const digits = abs > 0 && abs < 0.01 ? 4 : abs < 1 ? 3 : 2;
  return v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const labels = {
  day: { label: 'Total hari ini', axis: ['00', '06', '12', '18', '24'], unit: 'jam' },
  week: { label: 'Total 7 hari', axis: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'], unit: 'hari' },
  month: { label: 'Total 30 hari', axis: ['1', '8', '15', '22', '30'], unit: 'hari' },
};

const current = computed(() => {
  const d = live.value || {};
  const meta = labels[period.value];
  const bars = Array.isArray(d.bars) && d.bars.length ? d.bars.map((h) => Number(h) || 0) : [];
  const total = Number(d.totalKwh) || 0;
  const avg = bars.length ? total / bars.length : 0;
  return {
    label: meta.label,
    total: d.totalKwhLabel || fmtKwh(total),
    cost: d.totalCost ? `Est. ${d.totalCost}` : 'Belum ada data',
    bars: bars.length ? bars : Array(period.value === 'day' ? 24 : period.value === 'week' ? 7 : 30).fill(0),
    nowIdx: period.value === 'day' ? new Date().getHours() : Math.max(0, bars.length - 1),
    axis: meta.axis,
    s3l: `Rata-rata/${meta.unit}`,
    s3: fmtKwh(avg),
  };
});

const usageRows = computed(() => {
  const devs = live.value?.devices || [];
  return devs.map((r) => ({
    name: r.name || r.devId || 'Perangkat',
    room: r.room || r.nodeId || '',
    kwh: r.kwh || '0,000',
    cost: r.cost || '',
    pct: r.pct || 0,
  }));
});

async function load() {
  try {
    live.value = await api.usage(period.value);
  } catch {
    live.value = { source: 'error', totalKwh: 0, bars: [], devices: [] };
  }
}

function setPeriod(id) {
  period.value = id;
  load();
}

onMounted(load);
</script>
