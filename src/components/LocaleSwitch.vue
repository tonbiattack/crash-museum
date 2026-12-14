<script setup lang="ts">
import { currentLocale, t, toggleLocale } from '@/i18n';
</script>

<template>
  <button
    type="button"
    class="locale-switch"
    data-testid="locale-switch"
    :aria-label="t('locale.switch')"
    :lang="currentLocale === 'ja' ? 'en' : 'ja'"
    @click="toggleLocale"
  >
    {{ t('locale.button') }}
  </button>
</template>

<style scoped>
.locale-switch {
  min-height: 2rem;
  padding: 0.2rem 0.6rem;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--ink-muted);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.locale-switch:hover {
  color: var(--ink);
  background: var(--surface-muted);
}
</style>
