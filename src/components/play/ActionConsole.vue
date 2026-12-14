<script setup lang="ts">
import type { Action } from '@/engine/types';
import { localized } from '@/i18n/labels';
import { t } from '@/i18n';

export interface ActionItem {
  action: Action;
  availability: 'available' | 'exhausted' | 'locked' | 'inactive';
}

defineProps<{ items: readonly ActionItem[] }>();
const emit = defineEmits<{ run: [actionId: string] }>();

function kindLabel(kind: Action['kind']): string {
  if (kind === 'investigate') return t('play.actions.investigate');
  if (kind === 'mitigate') return t('play.actions.mitigate');
  return t('play.actions.prevent');
}

function reason(item: ActionItem): string {
  if (item.availability === 'locked') return t('play.actions.locked');
  if (item.availability === 'exhausted') return t('play.actions.exhausted');
  if (item.availability === 'inactive') return t('play.actions.inactive');
  return '';
}
</script>

<template>
  <ul class="actions">
    <li v-for="item in items" :key="item.action.id" class="action">
      <button
        type="button"
        class="btn action__button"
        :data-testid="`action-${item.action.id}`"
        :disabled="item.availability !== 'available'"
        @click="emit('run', item.action.id)"
      >
        <span class="action__name">{{ localized(item.action.label) }}</span>
      </button>
      <p class="action__meta small muted">
        <span class="badge">{{ kindLabel(item.action.kind) }}</span>
        <span class="mono">{{ t('play.actions.cost', { seconds: item.action.costSeconds }) }}</span>
        <span v-if="item.action.risk === 'risky'" class="badge badge--warning">{{
          t('play.actions.risk')
        }}</span>
      </p>
      <p v-if="reason(item)" class="action__reason small muted">{{ reason(item) }}</p>
      <p class="action__desc small muted">{{ localized(item.action.description) }}</p>
    </li>
  </ul>
</template>

<style scoped>
.actions {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.action {
  border-bottom: 1px dashed var(--line);
  padding-bottom: 0.6rem;
}

.action:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}

.action__button {
  width: 100%;
  justify-content: flex-start;
  text-align: left;
}

.action__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.5rem;
  margin-top: 0.3rem;
}

.action__reason {
  margin-top: 0.2rem;
  color: var(--warning);
}

.action__desc {
  margin-top: 0.2rem;
}
</style>
