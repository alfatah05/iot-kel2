import { reactive } from 'vue';

export const dialogState = reactive({
  open: false,
  title: '',
  message: '',
  confirmText: 'OK',
  cancelText: 'Batal',
  danger: false,
  alert: true,
});

let resolver = null;

function settle(value) {
  dialogState.open = false;
  const done = resolver;
  resolver = null;
  if (done) done(value);
}

export function showAlert(message, title = '') {
  return new Promise((resolve) => {
    if (resolver) resolver(false);
    dialogState.title = title;
    dialogState.message = String(message || '');
    dialogState.confirmText = 'OK';
    dialogState.cancelText = 'Batal';
    dialogState.danger = false;
    dialogState.alert = true;
    dialogState.open = true;
    resolver = resolve;
  });
}

export function showConfirm({
  title = '',
  message,
  confirmText = 'Ya',
  cancelText = 'Batal',
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    if (resolver) resolver(false);
    dialogState.title = title;
    dialogState.message = String(message || '');
    dialogState.confirmText = confirmText;
    dialogState.cancelText = cancelText;
    dialogState.danger = Boolean(danger);
    dialogState.alert = false;
    dialogState.open = true;
    resolver = resolve;
  });
}

export function dialogConfirm() {
  settle(true);
}

export function dialogCancel() {
  settle(false);
}
