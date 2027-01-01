<template>
  <div class="bars pick">
    <button
      v-for="(h, i) in bars"
      :key="i"
      type="button"
      :class="{ sel: i === selected }"
      :disabled="i > nowIdx"
      :aria-label="`Bar ${i + 1}`"
      :aria-pressed="i === selected"
      @click="$emit('pick', i === selected ? null : i)"
    >
      <div
        :class="{ now: i === nowIdx, future: i > nowIdx }"
        :style="{ height: Math.max(4, h) + '%' }"
      ></div>
    </button>
  </div>
</template>

<script setup>
defineProps({
  bars: { type: Array, required: true },
  nowIdx: { type: Number, required: true },
  selected: { type: Number, default: null },
});
defineEmits(['pick']);
</script>
