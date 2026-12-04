<template>
  <div class="view">
    <header class="header">
      <div class="who">
        <button class="icon-btn glass" type="button" aria-label="Kembali" @click="$router.back()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div class="who-text"><small>Akun</small><strong>Profil</strong></div>
      </div>
    </header>

    <div class="hero glass" style="text-align:center">
      <div style="margin:0 auto 12px;width:72px;height:72px;border-radius:999px;background:#fff;display:flex;align-items:center;justify-content:center">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>
      </div>
      <div class="big" style="justify-content:center"><b style="font-size:24px">{{ displayName }}</b></div>
      <div class="sub">{{ email }}</div>
    </div>

    <div class="sec"><h2>Akun</h2></div>
    <div class="s-card glass">
      <button class="s-row" type="button" @click="openSheet('name')">
        <span class="s-label">Nama tampilan</span><span class="s-value">{{ displayName }} ›</span>
      </button>
      <button class="s-row" type="button" @click="openSheet('email')">
        <span class="s-label">Email</span><span class="s-value">{{ email }} ›</span>
      </button>
      <button class="s-row" type="button" @click="openSheet('password')">
        <span class="s-label">Ubah password</span><span class="s-value">›</span>
      </button>
    </div>

    <div class="sec"><h2>Lainnya</h2></div>
    <div class="s-card glass">
      <div class="s-row"><span class="s-label">Bahasa</span><span class="s-value">Indonesia</span></div>
      <div class="s-row"><span class="s-label">Versi aplikasi</span><span class="s-value">1.0.0-preview</span></div>
    </div>

    <div class="s-card glass">
      <button class="s-row danger" type="button" @click="logout"><span class="s-label">Keluar</span><span class="s-value">›</span></button>
    </div>

    <BottomSheet v-model="sheetOpen" :title="sheetTitle" :subtitle="sheetSub">
      <div class="field">
        <label>{{ fieldLabel }}</label>
        <div class="field-box glass">
          <input v-model="draft" :type="sheetType === 'password' ? 'password' : 'text'" :placeholder="fieldPlaceholder" />
        </div>
      </div>
      <template #actions>
        <button class="btn-primary" type="button" @click="save">Simpan</button>
        <button class="btn-glass glass" type="button" @click="sheetOpen = false">Batal</button>
      </template>
    </BottomSheet>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import BottomSheet from '../components/ui/BottomSheet.vue';
import { useSessionStore } from '../stores/session.js';

const session = useSessionStore();
const router = useRouter();
const displayName = ref('Nabil');
const email = ref('nabil@rumah.id');
const sheetOpen = ref(false);
const sheetType = ref('');
const draft = ref('');

const sheetTitle = computed(() => ({ name: 'Ubah nama', email: 'Ubah email', password: 'Ubah password' }[sheetType.value] || ''));
const sheetSub = computed(() => ({ name: 'Ditampilkan di dashboard', email: 'Dipakai untuk login', password: 'Minimal 8 karakter' }[sheetType.value] || ''));
const fieldLabel = computed(() => ({ name: 'Nama tampilan', email: 'Email', password: 'Password baru' }[sheetType.value] || ''));
const fieldPlaceholder = computed(() => ({ name: 'Nama', email: 'email@contoh.com', password: '••••••••' }[sheetType.value] || ''));

function openSheet(type) {
  sheetType.value = type;
  draft.value = type === 'password' ? '' : (type === 'name' ? displayName.value : email.value);
  sheetOpen.value = true;
}
function save() {
  if (sheetType.value === 'name' && draft.value.trim()) displayName.value = draft.value.trim();
  if (sheetType.value === 'email' && draft.value.trim()) email.value = draft.value.trim();
  sheetOpen.value = false;
}
function logout() { session.logout(); router.replace('/login'); }
</script>
