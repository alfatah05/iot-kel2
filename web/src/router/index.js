import { createRouter, createWebHistory } from 'vue-router';
import { getToken } from '../api/client.js';

const routes = [
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue'), meta: { public: true, hideNav: true } },
  { path: '/', name: 'dashboard', component: () => import('../views/DashboardView.vue') },
  { path: '/usage', name: 'usage', component: () => import('../views/UsageView.vue') },
  { path: '/activity', name: 'activity', component: () => import('../views/ActivityView.vue') },
  { path: '/settings', name: 'settings', component: () => import('../views/SettingsView.vue') },
  { path: '/profile', name: 'profile', component: () => import('../views/ProfileView.vue'), meta: { hideNav: true } },
  { path: '/notifications', name: 'notifications', component: () => import('../views/NotifView.vue'), meta: { hideNav: true } },
  { path: '/devices/:nodeId', name: 'device', component: () => import('../views/DeviceDetailView.vue'), meta: { hideNav: true } },
  { path: '/nodes/:nodeId', name: 'node', component: () => import('../views/NodeDetailView.vue'), meta: { hideNav: true } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

router.beforeEach((to) => {
  if (to.meta.public) return true;
  if (!getToken()) return { name: 'login', query: { redirect: to.fullPath } };
  return true;
});

export default router;
