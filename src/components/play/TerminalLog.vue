<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

import { t } from '@/i18n';

export interface LogEntry {
  id: number;
  kind: 'system' | 'command' | 'result' | 'fault' | 'alert';
  text: string;
}

const props = defineProps<{ entries: readonly LogEntry[] }>();

const region = ref<HTMLElement | null>(null);

watch(
  () => props.entries.length,
  async () => {
    await nextTick();
    if (region.value) region.value.scrollTop = region.value.scrollHeight;
  },
);
</script>

<template>
  <div class="terminal" data-testid="terminal">
    <p v-if="entries.length === 0" class="terminal__empty small">{{ t('play.terminal.empty') }}</p>
    <ol ref="region" class="terminal__lines" aria-live="polite" aria-atomic="false">
      <li
        v-for="entry in entries"
        :key="entry.id"
        class="terminal__line"
        :class="`terminal__line--${entry.kind}`"
      >
        <span v-if="entry.kind === 'command'" class="terminal__prompt" aria-hidden="true">{{
          t('play.terminal.prompt')
        }}</span>
        {{ entry.text }}
      </li>
    </ol>
  </div>
</template>

<style scoped>
.terminal {
  background: #14171c;
  color: #e8eaed;
  border-radius: var(--radius-sm);
  padding: 0.6rem 0.7rem;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  line-height: 1.6;
}

.terminal__empty {
  color: #9aa1ad;
  margin: 0;
}

.terminal__lines {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 15rem;
  overflow-y: auto;
}

.terminal__prompt {
  color: #7db1ff;
  margin-right: 0.3rem;
}

.terminal__line--command {
  color: #ffffff;
}

.terminal__line--result {
  color: #c7ccd4;
}

.terminal__line--fault {
  color: #ffb4a8;
}

.terminal__line--alert {
  color: #ffd48a;
}

.terminal__line--system {
  color: #9aa1ad;
}
</style>
