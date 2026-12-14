<script setup lang="ts">
import { computed } from 'vue';

import type { Evidence } from '@/engine/types';
import { t } from '@/i18n';
import { localized } from '@/i18n/labels';

const props = defineProps<{
  evidence: readonly Evidence[];
  discovered: readonly string[];
}>();

const items = computed(() =>
  props.evidence.map((item) => ({
    ...item,
    found: props.discovered.includes(item.id),
  })),
);

const counts = computed(() => ({
  done: items.value.filter((item) => item.found).length,
  total: items.value.length,
}));
</script>

<template>
  <div class="evidence">
    <p class="small muted" data-testid="evidence-count">
      {{ t('play.evidence.count', counts) }}
    </p>
    <p v-if="counts.done === 0" class="muted small">{{ t('play.evidence.empty') }}</p>
    <ul class="evidence__list">
      <li
        v-for="item in items"
        :key="item.id"
        class="evidence__item"
        :class="{ 'evidence__item--found': item.found }"
        data-testid="evidence-item"
      >
        <h3 class="evidence__label">
          <span v-if="!item.found" aria-hidden="true">•</span>
          <span v-else aria-hidden="true">✓</span>
          {{ item.found ? localized(item.label) : '???' }}
          <span v-if="item.required && item.found" class="badge badge--accent small">{{
            t('play.evidence.required')
          }}</span>
        </h3>
        <p v-if="item.found" class="small evidence__detail">{{ localized(item.detail) }}</p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.evidence__list {
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.evidence__item {
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-sm);
  padding: 0.45rem 0.55rem;
  color: var(--ink-muted);
}

.evidence__item--found {
  border-style: solid;
  border-color: var(--line);
  background: var(--surface);
  color: var(--ink);
}

.evidence__label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
}

.evidence__detail {
  margin-top: 0.25rem;
  color: var(--ink-muted);
}
</style>
