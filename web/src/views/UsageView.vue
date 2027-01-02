<template>
  <div class="view">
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
        <span class="label">{{ displayLabel }}</span>
        <span class="delta">Live</span>
      </div>
      <div class="big" style="margin-top:14px"><b>{{ displayTotal }}</b><span>{{ unit }}</span></div>
      <UsageBars :bars="displayBars" :now-idx="displayNowIdx" :selected="selected" @pick="pick" />
      <div class="axis">
        <span v-for="(a, i) in displayAxis" :key="i">{{ a }}</span>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat"><span>Total</span><b>{{ displayTotal }} <small>{{ unit }}</small></b></div>
        <div class="stat"><span>{{ displayS3l }}</span><b>{{ displayS3 }} <small>{{ unit }}</small></b></div>
        <div class="stat"><span>Est. biaya</span><b>{{ displayCost }}</b></div>
      </div>
    </section>

    <div class="sec"><h2>Per perangkat</h2><span>{{ usageRows.length }} perangkat</span></div>
    <div v-if="!usageRows.length" class="empty">Belum ada data penggunaan</div>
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
            <b>{{ row.energy }} <small>{{ unit }} terpakai</small></b>
            <span>Total waktu nyala {{ row.onTime }}</span>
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
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { api } from '../api/client.js';
import { fmtWh } from '../utils/energi.js';
import { rupiahSingkat } from '../utils/rupiah.js';
import UsageBars from '../components/charts/UsageBars.vue';

const period = ref('day');
const periods = [
  { id: 'day', label: 'Hari ini' },
  { id: 'week', label: '7 hari' },
  { id: 'month', label: '30 hari' },
];
const live = ref(null);
const selected = ref(null);

const displayTotal = ref('0');
const displayS3 = ref('0');
const displayCost = ref('—');
const displayLabel = ref('Total hari ini');
const displayS3l = ref('Rata-rata/jam');
const displayBars = ref(Array(24).fill(4));
const displayAxis = ref(['00', '06', '12', '18', '24']);
const displayNowIdx = ref(new Date().getHours());

function fmtKwh(n) {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  const digits = abs > 0 && abs < 0.01 ? 4 : abs < 1 ? 3 : 2;
  return v.toLocaleString('id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function duration(sec) {
  const s = Math.round(Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h} j ${m} mnt`;
  return m ? `${m} mnt` : `${s} dtk`;
}

const labels = {
  day: { label: 'Total hari ini', axis: ['00', '06', '12', '18', '24'], unit: 'jam', n: 24 },
  week: { label: 'Total minggu ini', axis: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'], unit: 'hari', n: 7 },
  month: { label: 'Total 30 hari', axis: ['1', '8', '15', '22', '30'], unit: 'hari', n: 30 },
};

const isDaily = computed(() => period.value === 'day' || selected.value !== null);
const unit = computed(() => (isDaily.value ? 'Wh' : 'kWh'));
const fmtEnergy = (kwh) => (isDaily.value ? fmtWh(kwh) : fmtKwh(kwh));
const daysElapsed = () => (period.value === 'week' ? ((new Date().getDay() + 6) % 7) + 1 : 30);

function buildCurrent(d) {
  const meta = labels[period.value];
  const bars = Array.isArray(d?.bars) && d.bars.length ? d.bars.map((h) => Number(h) || 0) : Array(meta.n).fill(0);
  const total = Number(d?.totalKwh) || 0;
  const slots = period.value === 'day' ? new Date().getHours() + 1 : daysElapsed();
  const avg = slots ? total / slots : 0;
  return {
    label: meta.label,
    total: fmtEnergy(total),
    cost: d?.source === 'db' ? rupiahSingkat(d.totalCostValue) : '—',
    bars: bars.length ? bars : Array(meta.n).fill(0),
    nowIdx: period.value === 'day' ? new Date().getHours() : (period.value === 'week' ? daysElapsed() - 1 : 29),
    axis: d?.axis?.length ? d.axis : meta.axis,
    s3l: `Rata-rata/${meta.unit}`,
    s3: fmtEnergy(avg),
    n: meta.n,
  };
}

const usageRows = computed(() => {
  const devs = live.value?.devices || [];
  return devs.map((r) => ({
    name: r.name || r.devId || 'Perangkat',
    room: r.room || r.nodeId || '',
    energy: fmtEnergy(r.kwhValue),
    pct: r.pct || 0,
    onTime: duration(r.onSeconds),
  }));
});

function animateTo(target) {
  const steps = 12;
  let i = 0;
  const fromBars = displayBars.value.slice();
  const toBars = target.bars.slice();
  const fromN = fromBars.length;
  const toN = toBars.length;
  const timer = setInterval(() => {
    i += 1;
    const t = i / steps;
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    if (t <= 0.45) {
      const k = t / 0.45;
      displayBars.value = fromBars.map((v) => Math.max(4, v * (1 - k)));
      displayTotal.value = fmtEnergy(0);
      displayS3.value = fmtEnergy(0);
    } else {
      if (displayBars.value.length !== toN) {
        displayBars.value = Array(toN).fill(4);
        displayAxis.value = target.axis;
        displayNowIdx.value = target.nowIdx;
      }
      const k = (t - 0.45) / 0.55;
      displayBars.value = toBars.map((v) => Math.max(4, v * k));
      displayTotal.value = target.total;
      displayS3.value = target.s3;
    }
    if (i >= steps) {
      clearInterval(timer);
      displayBars.value = toBars.map((v) => Math.max(4, v));
      displayTotal.value = target.total;
      displayS3.value = target.s3;
      displayCost.value = target.cost;
      displayLabel.value = target.label;
      displayS3l.value = target.s3l;
      displayAxis.value = target.axis;
      displayNowIdx.value = target.nowIdx;
    }
  }, 28);
}

async function load(animate = false) {
  const asked = period.value;
  const askedSlot = selected.value;
  let data;
  try {
    data = await api.usage(asked, askedSlot);
  } catch {
    data = { source: 'error', totalKwh: 0, bars: [], devices: [] };
  }
  if (asked !== period.value || askedSlot !== selected.value) return;
  live.value = data;
  const built = buildCurrent(data);
  if (animate) animateTo(built);
  else {
    displayTotal.value = built.total;
    displayS3.value = built.s3;
    displayCost.value = built.cost;
    displayLabel.value = built.label;
    displayS3l.value = built.s3l;
    displayBars.value = built.bars.map((v) => Math.max(4, v));
    displayAxis.value = built.axis;
    displayNowIdx.value = built.nowIdx;
  }
}

function pick(i) {
  selected.value = i;
  load(false);
}

function setPeriod(id) {
  if (id === period.value) return;
  period.value = id;
  selected.value = null;
  load(true);
}

let refreshTimer = null;
onMounted(() => {
  load(false);
  refreshTimer = setInterval(() => load(false), 15_000);
});
onUnmounted(() => clearInterval(refreshTimer));
</script>
