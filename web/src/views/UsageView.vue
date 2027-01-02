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
        <button v-if="selected !== null" type="button" class="delta" @click="pick(null)">{{ live?.slot?.label || 'Memuat…' }} ✕</button>
        <span v-else class="delta">{{ live?.source === 'db' ? 'Live' : 'Menunggu data' }}</span>
      </div>
      <div class="big" style="margin-top:14px"><b>{{ current.total }}</b><span>{{ unit }}</span></div>
      <div v-if="current.note" class="sub">{{ current.note }}</div>
      <UsageBars :bars="current.bars" :now-idx="current.nowIdx" :selected="selected" @pick="pick" />
      <div class="axis">
        <span v-for="(a, i) in current.axis" :key="i">{{ a }}</span>
      </div>
      <div class="hr"></div>
      <div class="stats">
        <div class="stat">
          <span>Total</span>
          <b>{{ current.total }} <small>{{ unit }}</small></b>
        </div>
        <div class="stat">
          <span>{{ current.s3l }}</span>
          <b>{{ current.s3 }} <small>{{ unit }}</small></b>
        </div>
        <div class="stat">
          <span>Est. biaya</span>
          <b>{{ current.cost }}</b>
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
const selected = ref(null); // indeks bar yang diklik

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
  day: { label: 'Total hari ini', axis: ['00', '06', '12', '18', '24'], unit: 'jam' },
  week: { label: 'Total minggu ini', axis: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'], unit: 'hari' },
  month: { label: 'Total 30 hari', axis: ['1', '8', '15', '22', '30'], unit: 'hari' },
};

// data harian (tab hari ini atau satu hari yang diklik) pakai Wh, selain itu kWh
const isDaily = computed(() => period.value === 'day' || selected.value !== null);
const unit = computed(() => (isDaily.value ? 'Wh' : 'kWh'));
const fmtEnergy = (kwh) => (isDaily.value ? fmtWh(kwh) : fmtKwh(kwh));
// jumlah hari yang sudah berjalan di periode ini (Senin = 1)
const daysElapsed = () => (period.value === 'week' ? ((new Date().getDay() + 6) % 7) + 1 : 30);

const current = computed(() => {
  const d = live.value || {};
  const meta = labels[period.value];
  const bars = Array.isArray(d.bars) && d.bars.length ? d.bars.map((h) => Number(h) || 0) : [];
  const total = Number(d.totalKwh) || 0;
  // hari ini: bagi dengan jam yang sudah berjalan, bukan selalu 24
  const slot = selected.value !== null ? d.slot : null;
  const slots = slot
    ? (period.value === 'day' ? 1 : slot.hours)
    : period.value === 'day' ? new Date().getHours() + 1 : daysElapsed();
  const avg = slots ? total / slots : 0;
  return {
    label: slot ? `Total ${period.value === 'day' ? 'jam ' : ''}${slot.label}` : meta.label,
    total: fmtEnergy(total),
    cost: d.source === 'db' ? rupiahSingkat(d.totalCostValue) : '—',
    note: d.source === 'db' ? '' : 'Belum ada data',
    bars: bars.length ? bars : Array(period.value === 'day' ? 24 : period.value === 'week' ? 7 : 30).fill(0),
    nowIdx: period.value === 'day' ? new Date().getHours() : (period.value === 'week' ? daysElapsed() - 1 : 29),
    axis: d.axis?.length ? d.axis : meta.axis,
    s3l: `Rata-rata/${slot ? 'jam' : meta.unit}`,
    s3: fmtEnergy(avg),
  };
});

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

async function load() {
  const asked = period.value;
  const askedSlot = selected.value;
  let data;
  try {
    data = await api.usage(asked, askedSlot);
  } catch {
    data = { source: 'error', totalKwh: 0, bars: [], devices: [] };
  }
  // abaikan balasan lama kalau tab sudah diganti
  if (asked !== period.value || askedSlot !== selected.value) return;
  // grafik tetap dipertahankan kalau permintaan gagal
  live.value = data;
}

function pick(i) {
  selected.value = i;
  load();
}

function setPeriod(id) {
  period.value = id;
  selected.value = null;
  live.value = null;
  load();
}

let refreshTimer = null;
onMounted(() => {
  load();
  refreshTimer = setInterval(load, 15_000);
});
onUnmounted(() => clearInterval(refreshTimer));
</script>
