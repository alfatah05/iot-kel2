<template>
  <div class="view">
    <div class="login-wrap">
      <div class="login-brand">
        <div class="logo">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>
        </div>
        <h1>Dewa IoT</h1>
        <p>{{ mode === 'register' ? 'Buat akun baru' : 'Masuk ke akun kamu' }}</p>
      </div>

      <template v-if="mode === 'login'">
        <div class="field">
          <label for="email">Email</label>
          <div class="field-box glass">
            <input id="email" v-model="email" type="email" placeholder="nama@email.com" autocomplete="username" @keyup.enter="submit" />
          </div>
        </div>
        <div class="field">
          <label for="password">Password</label>
          <div class="field-box glass">
            <input id="password" v-model="password" type="password" placeholder="Password" autocomplete="current-password" @keyup.enter="submit" />
          </div>
        </div>
      </template>

      <template v-else>
        <div class="field">
          <label for="name">Nama</label>
          <div class="field-box glass">
            <input id="name" v-model="displayName" type="text" maxlength="100" placeholder="Nama tampilan" autocomplete="name" />
          </div>
        </div>
        <div class="field">
          <label for="reg-email">Email</label>
          <div class="field-box glass">
            <input id="reg-email" v-model="email" type="email" placeholder="nama@email.com" autocomplete="email" />
          </div>
        </div>
        <div class="field">
          <label for="reg-password">Password</label>
          <div class="field-box glass">
            <input id="reg-password" v-model="password" type="password" placeholder="Minimal 6 karakter" autocomplete="new-password" />
          </div>
        </div>
        <div class="field">
          <label for="reg-password2">Ulangi password</label>
          <div class="field-box glass">
            <input id="reg-password2" v-model="password2" type="password" placeholder="Ketik password lagi" autocomplete="new-password" @keyup.enter="submit" />
          </div>
        </div>
      </template>

      <p v-if="error" class="pill red" style="margin:0">{{ error }}</p>

      <button class="btn-primary" type="button" :disabled="busy || !canSubmit" @click="submit">
        {{ busy ? 'Memproses…' : mode === 'register' ? 'Daftar' : 'Masuk' }}
      </button>

      <button v-if="mode === 'login'" type="button" class="btn-glass glass" style="font-size:13px" @click="switchMode('register')">
        Belum punya akun? Daftar
      </button>
      <button v-else type="button" class="btn-glass glass" style="font-size:13px" @click="switchMode('login')">
        Sudah punya akun? Masuk
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';
import { initPush } from '../native/push.js';

const session = useSessionStore();
const nodes = useNodesStore();
const router = useRouter();
const route = useRoute();

const email = ref('');
const password = ref('');
const password2 = ref('');
const displayName = ref('');
const error = ref('');
const busy = ref(false);
const mode = ref('login');

const canSubmit = computed(() => {
  if (!email.value.trim() || password.value.length < 6) return false;
  if (mode.value === 'register') {
    return displayName.value.trim().length > 0 && password2.value.length >= 6;
  }
  return true;
});

function switchMode(next) {
  mode.value = next;
  error.value = '';
  password.value = '';
  password2.value = '';
}

async function submit() {
  error.value = '';
  if (mode.value === 'register' && password.value !== password2.value) {
    error.value = 'Password tidak sama';
    return;
  }
  busy.value = true;
  try {
    if (mode.value === 'register') {
      await session.registerFirstUser(email.value.trim(), password.value, displayName.value.trim());
    } else {
      await session.loginWithPassword(email.value.trim(), password.value);
    }
    await session.refreshSettings();
    await nodes.fetchAll();
    await initPush().catch(() => {});
    router.replace(route.query.redirect || '/');
  } catch (e) {
    if (e.data?.err === 'email_taken') {
      error.value = 'Email sudah terdaftar';
    } else if (e.data?.err === 'invalid_credentials') {
      error.value = 'Email atau password salah';
    } else if (e.data?.err === 'invalid_body') {
      error.value = 'Data tidak valid';
    } else if (e.data?.err === 'database_unavailable') {
      error.value = 'Database belum terhubung';
    } else {
      error.value = e.message || 'Gagal';
    }
  } finally {
    busy.value = false;
  }
}
</script>
