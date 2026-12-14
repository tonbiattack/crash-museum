<script setup lang="ts">
import type { MetricDefinition } from '@/engine/types';
import { formatNumber, formatPercent, t } from '@/i18n';
import { localized } from '@/i18n/labels';

const props = defineProps<{
  metrics: readonly MetricDefinition[];
  values: Record<string, number>;
  initial: Record<string, number>;
}>();

function formatValue(metric: MetricDefinition, value: number): string {
  switch (metric.unit) {
    case 'percent':
      return formatPercent(value, 1);
    case 'ms':
      return `${formatNumber(value)} ms`;
    case 'rps':
      return `${formatNumber(value)} rps`;
    case 'bytes':
      return `${formatNumber(value)} B`;
    default:
      return formatNumber(value);
  }
}

function deltaOf(metric: MetricDefinition): number {
  return Math.round((props.values[metric.id] ?? 0) - (props.initial[metric.id] ?? 0));
}

function deltaLabel(metric: MetricDefinition): string {
  const delta = deltaOf(metric);
  if (delta === 0) return '±0';
  return `${delta > 0 ? '+' : ''}${formatNumber(delta)}`;
}

function deltaTone(metric: MetricDefinition): string {
  const delta = deltaOf(metric);
  if (delta === 0) return 'flat';
  const worse = metric.higherIsBetter ? delta < 0 : delta > 0;
  return worse ? 'worse' : 'better';
}
</script>

<template>
  <div class="metrics">
    <p v-if="metrics.length === 0" class="muted small">{{ t('play.metrics.empty') }}</p>
    <dl v-else class="metrics__grid">
      <div
        v-for="metric in metrics"
        :key="metric.id"
        class="metric"
        :data-testid="`metric-${metric.id}`"
      >
        <dt class="metric__label">{{ localized(metric.label) }}</dt>
        <dd class="metric__value mono">{{ formatValue(metric, values[metric.id] ?? 0) }}</dd>
        <dd class="metric__delta small" :class="`metric__delta--${deltaTone(metric)}`">
          <span class="visually-hidden">{{ t('play.metrics.delta') }}: </span>
          {{ deltaLabel(metric) }}
        </dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.metrics__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: 0.75rem;
  margin: 0;
}

.metric {
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  padding: 0.5rem 0.6rem;
  background: var(--surface);
}

.metric__label {
  font-size: 0.78rem;
  color: var(--ink-muted);
  line-height: 1.4;
}

.metric__value {
  margin: 0.15rem 0 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.metric__delta {
  margin: 0;
  font-family: var(--font-mono);
}

.metric__delta--worse {
  color: var(--danger);
}

.metric__delta--better {
  color: var(--success);
}

.metric__delta--flat {
  color: var(--ink-muted);
}
</style>
