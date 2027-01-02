import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { api, getToken } from '../api/client.js';

let started = false;
let currentToken = '';

export function currentPushToken() {
  return currentToken;
}

export async function initPush() {
  if (!Capacitor.isNativePlatform() || !getToken()) return;
  if (!started) {
    started = true;
    await PushNotifications.addListener('registration', async (ev) => {
      currentToken = ev.value || '';
      if (!currentToken || !getToken()) return;
      try {
        await api.registerPush(currentToken, Capacitor.getPlatform());
      } catch (e) {
        console.warn('push register', e.message || e);
      }
    });
    await PushNotifications.addListener('registrationError', (err) => {
      console.warn('push registration', err);
    });
    try {
      await PushNotifications.createChannel({
        id: 'dewa_alerts',
        name: 'Dewa IoT',
        description: 'Status perangkat dan pemakaian',
        importance: 4,
        visibility: 1,
        sound: 'default',
      });
    } catch {
      /* channel sudah ada, atau plugin menolak */
    }
  }
  const perm = await PushNotifications.requestPermissions();
  if (perm.receive !== 'granted') return;
  await PushNotifications.register();
}

export async function unregisterPush() {
  if (!currentToken || !getToken()) return;
  try {
    await api.unregisterPush(currentToken, Capacitor.getPlatform?.() || 'android');
  } catch {
    /* token sesi sudah tidak berlaku */
  }
  currentToken = '';
}
