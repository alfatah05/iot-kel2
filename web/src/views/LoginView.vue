<template>
  <div class="view">
    <div class="login-wrap">
      <div class="login-brand">
        <div class="logo">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>
        </div>
        <h1>IoT Monitor</h1>
        <p>Pantau &amp; kendalikan rumah pintar</p>
      </div>

      <div class="field">
        <label for="email">Email</label>
        <div class="field-box glass">
          <input id="email" v-model="email" type="email" placeholder="nama@email.com" autocomplete="username" @keyup.enter="submit" />
        </div>
      </div>
      <div class="field">
        <label for="password">Password</label>
        <div class="field-box glass">
          <input id="password" v-model="password" type="password" placeholder="Minimal 6 karakter" autocomplete="current-password" @keyup.enter="submit" />
        </div>
      </div>

      <p v-if="error" class="pill red" style="margin:0">{{ error }}</p>

      <button class="btn-primary" type="button" :disabled="busy || !email.trim() || password.length < 6" @click="submit">
        {{ busy ? 'Memproses…' : mode === 'register' ? 'Buat akun pertama' : 'Masuk' }}
      </button>

      <button v-if="mode === 'login'" type="button" class="btn-glass glass" style="font-size:13px" @click="mode = 'register'">
        Belum ada user? Daftar pertama (sekali)
      </button>
      <button v-else type="button" class="btn-glass glass" style="font-size:13px" @click="mode = 'login'">
        Sudah punya akun? Masuk
      </button>

      <p style="text-align:center;font-size:12px;color:var(--color-fg-muted);margin:0">
        Stage 3 · akun dari database
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '../stores/session.js';
import { useNodesStore } from '../stores/nodes.js';

const session = useSessionStore();
const nodes = useNodesStore();
const router = useRouter();
const route = useRoute();

const email = ref('');
const password = ref('');
const error = ref('');
const busy = ref(false);
const mode = ref('login');

async function submit() {
  error.value = '';
  busy.value = true;
  try {
    if (mode.value === 'register') {
      await session.registerFirstUser(email.value.trim(), password.value);
    } else {
      await session.loginWithPassword(email.value.trim(), password.value);
    }
    await session.refreshSettings();
    await nodes.fetchAll();
    router.replace(route.query.redirect || '/');
  } catch (e) {
    if (e.data?.err === 'registration_closed') {
      error.value = 'Registrasi ditutup — user sudah ada. Silakan masuk.';
      mode.value = 'login';
    } else if (e.data?.err === 'invalid_credentials') {
      error.value = 'Email atau password salah';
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
