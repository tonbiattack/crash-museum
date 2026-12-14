<script setup lang="ts">
import { computed } from 'vue';

import { formatNumber, t } from '@/i18n';

const props = defineProps<{
  health: number;
  phase: string;
  recoveryHold: number;
}>();

const band = computed(() => {
  if (props.phase === 'resolved') return 'stable';
  if (props.phase === 'failed') return 'critical';
  if (props.recoveryHold > 0) return 'recovering';
  if (props.health >= 70) return 'stable';
  if (props.health >= 40) return 'degraded';
  return 'critical';
});

const bandLabel = computed(() => t(`play.health.${band.value}` as 'play.health.stable'));
</script>

<template>
  <section class="health" :class="`health--${band}`" data-testid="play-health">
    <div class="health__head">
      <h2 class="health__label">{{ t('play.health.label') }}</h2>
      <span class="health__value" data-testid="play-health-value">{{
        t('play.health.value', { value: formatNumber(health) })
      }}</span>
    </div>
    <div
      class="health__track"
      role="meter"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="Math.round(health)"
      :aria-label="t('play.health.label')"
    >
      <div class="health__fill" :style="{ width: `${health}%` }"></div>
    </div>
    <p class="health__band" data-testid="play-health-band">{{ bandLabel }}</p>
  </section>
</template>

<style scoped>
.health {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 0.9rem;
}

.health__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.health__label {
  font-size: 0.9rem;
  color: var(--ink-muted);
}

.health__value {
  font-family: var(--font-mono);
  font-size: 1.35rem;
  font-weight: 700;
}

.health__track {
  margin-top: 0.5rem;
  height: 0.7rem;
  background: var(--surface-muted);
  border: 1px solid var(--line);
  border-radius: 999px;
  overflow: hidden;
}

.health__fill {
  height: 100%;
  background: var(--success);
  transition: width 220ms ease;
}

.health--degraded .health__fill {
  background: var(--warning);
}

.health--critical .health__fill {
  background: var(--danger);
}

.health--recovering .health__fill {
  background: var(--accent);
}

.health__band {
  margin-top: 0.35rem;
  font-size: 0.85rem;
  color: var(--ink-muted);
}

.health--critical .health__band {
  color: var(--danger);
  font-weight: 600;
}
</style>
