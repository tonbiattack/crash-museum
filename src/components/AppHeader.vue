<script setup lang="ts">
import LocaleSwitch from '@/components/LocaleSwitch.vue';
import { t } from '@/i18n';
</script>

<template>
  <header class="app-header">
    <div class="container app-header__inner">
      <RouterLink :to="{ name: 'museum' }" class="app-brand">
        <span class="app-brand__mark" aria-hidden="true">CM</span>
        <span class="app-brand__text">
          <span class="app-brand__name">{{ t('app.name') }}</span>
          <span class="app-brand__tagline">{{ t('app.tagline') }}</span>
        </span>
      </RouterLink>

      <nav class="app-nav" :aria-label="t('nav.label')">
        <RouterLink :to="{ name: 'museum' }" class="app-nav__link">
          {{ t('nav.museum') }}
        </RouterLink>
        <RouterLink :to="{ name: 'about' }" class="app-nav__link">
          {{ t('nav.about') }}
        </RouterLink>
        <LocaleSwitch />
      </nav>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}

.app-header__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.5rem;
  padding-block: 0.7rem;
}

.app-brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  color: var(--ink);
  text-decoration: none;
}

.app-brand__mark {
  display: grid;
  place-items: center;
  width: 2.1rem;
  height: 2.1rem;
  border: 1px solid var(--ink);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.app-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.app-brand__name {
  font-weight: 700;
  font-size: 1.02rem;
}

.app-brand__tagline {
  color: var(--ink-muted);
  font-size: 0.75rem;
}

.app-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}

.app-nav__link {
  padding: 0.3rem 0.6rem;
  border-radius: var(--radius-sm);
  color: var(--ink-muted);
  font-weight: 600;
  text-decoration: none;
}

.app-nav__link:hover {
  color: var(--ink);
  background: var(--surface-muted);
}

.app-nav__link.router-link-exact-active {
  color: var(--ink);
  box-shadow: inset 0 -2px 0 var(--accent);
}
</style>
