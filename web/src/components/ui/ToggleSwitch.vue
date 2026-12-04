<template>
  <button
    type="button"
    class="switch"
    :class="{ on: modelValue }"
    role="switch"
    :aria-checked="modelValue"
    :disabled="disabled"
    :style="disabled ? 'opacity:.45;cursor:not-allowed' : ''"
    @click="onClick"
  >
    <span class="knob"></span>
  </button>
</template>

<script setup>
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
});
const emit = defineEmits(['update:modelValue']);
function onClick() {
  if (props.disabled) return;
  emit('update:modelValue', !props.modelValue);
}
</script>
