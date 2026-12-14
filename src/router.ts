import { createRouter, createWebHistory } from 'vue-router';

import { t } from './i18n';
import MuseumView from './views/MuseumView.vue';

export const routes = [
  {
    path: '/',
    name: 'museum',
    component: MuseumView,
  },
  {
    path: '/about',
    name: 'about',
    component: () => import('./views/AboutView.vue'),
  },
  {
    path: '/cases/:caseId/play',
    name: 'play',
    component: () => import('./views/PlayView.vue'),
    props: true,
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('./views/NotFoundView.vue'),
  },
];

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

router.afterEach((to) => {
  if (to.name === 'play') return;
  const titleKey = to.name === 'about' ? 'about.title' : 'museum.title';
  document.title = `${t(titleKey)} · ${t('app.name')}`;
});
