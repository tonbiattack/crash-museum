<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { t } from '@/i18n';

const emit = defineEmits<{ close: [] }>();

const stepKeys = ['play.tutorial.step1', 'play.tutorial.step2', 'play.tutorial.step3', 'play.tutorial.step4'] as const;
const step = ref(0);
const isLast = computed(() => step.value >= stepKeys.length - 1);
const panel = ref<HTMLElement | null>(null);

onMounted(() => {
  panel.value?.focus();
});

function next(): void {
  if (isLast.value) {
    emit('close');
    return;
  }
  step.value += 1;
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.stopPropagation();
    emit('close');
    return;
  }
  if (event.key !== 'Tab' || !panel.value) return;

  const focusable = [...panel.value.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')];
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
</script>

<template>
  <div class="tutorial-backdrop" data-testid="tutorial">
    <section
      ref="panel"
      class="tutorial panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
      tabindex="-1"
      @keydown="onKeydown"
    >
      <header class="panel__header">
        <h2 id="tutorial-title">{{ t('play.tutorial.title') }}</h2>
        <button type="button" class="btn btn--ghost small" data-testid="tutorial-close" @click="emit('close')">
          {{ t('play.tutorial.skip') }}
        </button>
      </header>
      <div class="panel__body stack">
        <p class="small muted">{{ t('play.tutorial.step', { current: step + 1, total: stepKeys.length }) }}</p>
        <p>{{ t(stepKeys[step] ?? stepKeys[0]) }}</p>
        <div class="cluster">
          <button type="button" class="btn btn--primary" data-testid="tutorial-next" @click="next">
            {{ isLast ? t('play.tutorial.done') : t('play.tutorial.next') }}
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.tutorial-backdrop {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgb(15 17 21 / 45%);
}

.tutorial {
  width: min(34rem, 100%);
  box-shadow: 0 12px 40px rgb(0 0 0 / 18%);
}

.tutorial:focus {
  outline: none;
}
</style>
