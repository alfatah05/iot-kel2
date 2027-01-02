import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { Capacitor } from '@capacitor/core';
import App from './App.vue';
import router from './router/index.js';
import { initPush } from './native/push.js';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

createApp(App).use(createPinia()).use(router).mount('#app');

if (!Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

initPush().catch(() => {});
