<template>
  <div class="home-dd" :class="{ open }" role="listbox" :aria-hidden="!open">
    <button
      v-for="h in homes"
      :key="h.id"
      type="button"
      role="option"
      :class="{ active: h.id === modelValue }"
      :aria-selected="h.id === modelValue"
      @click="select(h)"
    >
      <span class="dd-ic" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>
      </span>
      <span class="dd-tx">
        <b>{{ h.name }}</b>
        <span>{{ h.sub }}</span>
      </span>
      <svg v-if="h.id === modelValue" class="dd-check" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>
    </button>
  </div>
</template>

<script setup>
defineProps({
  open: { type: Boolean, default: false },
  modelValue: { type: String, default: 'main' },
  homes: {
    type: Array,
    default: () => [
      { id: 'main', name: 'Rumah Utama', sub: '6 perangkat · online' },
      { id: 'kos', name: 'Kos Lt.2', sub: '2 perangkat' },
      { id: 'kantor', name: 'Kantor', sub: 'Offline' },
    ],
  },
});
const emit = defineEmits(['update:modelValue', 'select', 'close']);

function select(h) {
  emit('update:modelValue', h.id);
  emit('select', h);
  emit('close');
}
</script>
