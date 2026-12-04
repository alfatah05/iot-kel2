<template>
  <div class="page">
    <PageHeader title="Profil" subtitle="Akun & sesi" back :show-notif="false" :show-refresh="false" />

    <div class="list-card" style="padding:16px">
      <div class="muted" style="font-size:12px;margin-bottom:8px">API token aktif</div>
      <input v-model="draft" class="field" type="password" autocomplete="off" />
      <button class="btn-primary" style="margin-top:12px" @click="save">Simpan token</button>
      <button class="btn-ghost" style="margin-top:10px;width:100%" @click="out">Keluar</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import PageHeader from '../components/layout/PageHeader.vue';
import { useSessionStore } from '../stores/session.js';

const session = useSessionStore();
const router = useRouter();
const draft = ref(session.token);

function save() {
  session.login(draft.value);
  router.push('/');
}
function out() {
  session.logout();
  router.replace('/login');
}
</script>
