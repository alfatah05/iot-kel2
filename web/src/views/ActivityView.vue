<template>
  <div class="page">
    <PageHeader title="Activity" subtitle="Log terbaru" @refresh="refresh" />

    <div class="list-card" style="padding:8px 16px">
      <div class="timeline">
        <div v-for="(e, i) in events" :key="i" class="timeline-item">
          <div class="dot"></div>
          <div>
            <div style="font-weight:600;font-size:14px">{{ e.title }}</div>
            <div class="muted" style="font-size:12px;margin-top:2px">{{ e.meta }}</div>
          </div>
        </div>
      </div>
      <div v-if="!events.length" class="empty">Belum ada aktivitas tersimpan</div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import PageHeader from '../components/layout/PageHeader.vue';
import { useNodesStore } from '../stores/nodes.js';

const nodes = useNodesStore();

const events = computed(() => {
  const out = [];
  for (const n of nodes.list) {
    for (const c of n.cmds || []) {
      out.push({
        title: `Perintah ${c.action} · ${c.dev}`,
        meta: `${n.id} · ${c.state}${c.err ? ' · ' + c.err : ''}`,
      });
    }
    if (n.online) out.push({ title: `${n.id} online`, meta: n.fw ? `fw ${n.fw}` : 'node' });
  }
  return out.slice(0, 30);
});

function refresh() {
  nodes.fetchAll();
}
</script>
