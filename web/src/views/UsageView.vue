<template>
  <div class="page">
    <PageHeader title="Usage" subtitle="Estimasi pemakaian" @refresh="noop" />

    <div class="seg">
      <button type="button" :class="{ on: period === 'day' }" @click="period = 'day'">Hari</button>
      <button type="button" :class="{ on: period === 'week' }" @click="period = 'week'">7 hari</button>
      <button type="button" :class="{ on: period === 'month' }" @click="period = 'month'">30 hari</button>
    </div>

    <section class="hero" style="margin-top:14px">
      <div class="label">Total (placeholder)</div>
      <div class="value">{{ totalLabel }}</div>
      <div class="soft" style="font-size:13px">MariaDB usage menyusul di fase 2</div>
      <div class="chart" style="margin-top:16px">
        <span v-for="(b, i) in bars" :key="i" :class="{ now: i === bars.length - 1 }" :style="{ height: b + '%' }"></span>
      </div>
    </section>

    <div class="section-title"><span>Per perangkat</span></div>
    <div class="list-card">
      <div v-for="n in nodes.list" :key="n.id" class="list-row" style="cursor:default">
        <div>
          <div style="font-weight:600">{{ n.id }}</div>
          <div class="muted" style="font-size:12px">{{ n.online ? 'online' : 'offline' }}</div>
        </div>
        <div class="chev muted">— kWh</div>
      </div>
      <div v-if="!nodes.list.length" class="empty">Belum ada data node</div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import PageHeader from '../components/layout/PageHeader.vue';
import { useNodesStore } from '../stores/nodes.js';

const nodes = useNodesStore();
const period = ref('day');
const bars = computed(() => {
  const n = period.value === 'day' ? 12 : period.value === 'week' ? 7 : 10;
  return Array.from({ length: n }, () => 20 + Math.round(Math.random() * 70));
});
const totalLabel = computed(() => (period.value === 'day' ? '0,0 kWh' : period.value === 'week' ? '0,0 kWh' : '0,0 kWh'));
function noop() {}
</script>

<style scoped>
.seg {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;
  padding: 4px; border-radius: 16px; background: rgba(255,255,255,0.06);
  border: 1px solid var(--divider);
}
.seg button {
  border: 0; background: transparent; color: var(--color-fg-muted);
  padding: 10px 8px; border-radius: 12px; cursor: pointer; font-weight: 600; font-size: 13px;
}
.seg button.on { background: rgba(255,255,255,0.12); color: #fff; }
</style>
