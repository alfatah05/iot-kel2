<template>
  <Teleport to="body">
    <div class="dlg-backdrop" :class="{ open: dialogState.open }" @click="onBackdrop" />
    <div
      v-show="dialogState.open"
      class="dlg"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="dialogState.title ? 'app-dlg-title' : undefined"
    >
      <h3 v-if="dialogState.title" id="app-dlg-title">{{ dialogState.title }}</h3>
      <p>{{ dialogState.message }}</p>
      <div class="dlg-actions">
        <button
          class="btn-primary"
          :class="{ danger: dialogState.danger }"
          type="button"
          @click="dialogConfirm"
        >
          {{ dialogState.confirmText }}
        </button>
        <button v-if="!dialogState.alert" class="btn-glass" type="button" @click="dialogCancel">
          {{ dialogState.cancelText }}
        </button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { dialogState, dialogConfirm, dialogCancel } from '../../ui/dialog.js';

function onBackdrop() {
  if (dialogState.alert) dialogConfirm();
  else dialogCancel();
}
</script>

<style>
.dlg-backdrop {
  position: fixed; inset: 0; z-index: 40;
  background: rgba(0, 0, 0, 0.62);
  opacity: 0; pointer-events: none;
  transition: opacity 180ms ease;
}
.dlg-backdrop.open { opacity: 1; pointer-events: auto; }
.dlg {
  position: fixed; z-index: 41;
  left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: calc(100% - 40px); max-width: 360px;
  background: #1c1c1c;
  border-radius: 28px;
  padding: 22px 20px 18px;
}
.dlg h3 {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.dlg p {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.78);
}
.dlg-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 18px;
}
.dlg .btn-primary.danger {
  background: #ffafaf;
  color: #000;
}
</style>
