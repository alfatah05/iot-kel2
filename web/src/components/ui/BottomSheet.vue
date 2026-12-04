<template>
  <Teleport to="body">
    <div class="sheet-backdrop" :class="{ open: modelValue }" @click="close" />
    <div
      class="sheet"
      :class="{ open: modelValue }"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.stop
    >
      <div class="sheet-handle" />
      <h3 :id="titleId">{{ title }}</h3>
      <p v-if="subtitle" class="sheet-sub">{{ subtitle }}</p>
      <div class="sheet-body">
        <slot />
      </div>
      <div v-if="$slots.actions" class="sheet-actions">
        <slot name="actions" />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue', 'close']);

const titleId = computed(() => 'sheet-title-' + Math.random().toString(36).slice(2, 8));

function close() {
  emit('update:modelValue', false);
  emit('close');
}
</script>
