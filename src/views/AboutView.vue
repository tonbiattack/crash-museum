<script setup lang="ts">
import { t } from '@/i18n';

const steps = [
  { title: 'about.flow.briefing.title', body: 'about.flow.briefing.body' },
  { title: 'about.flow.investigate.title', body: 'about.flow.investigate.body' },
  { title: 'about.flow.mitigate.title', body: 'about.flow.mitigate.body' },
  { title: 'about.flow.review.title', body: 'about.flow.review.body' },
] as const;
</script>

<template>
  <div class="container page">
    <header class="page-header">
      <div class="stack stack--tight">
        <h1>{{ t('about.title') }}</h1>
        <p>{{ t('about.lead') }}</p>
      </div>
    </header>

    <div class="about-grid">
      <section class="panel" aria-labelledby="flow-heading">
        <div class="panel__header">
          <h2 id="flow-heading">{{ t('about.flow.title') }}</h2>
        </div>
        <ol class="flow-list">
          <li v-for="step in steps" :key="step.title">
            <h3>{{ t(step.title) }}</h3>
            <p class="muted">{{ t(step.body) }}</p>
          </li>
        </ol>
      </section>

      <div class="stack">
        <section class="panel" aria-labelledby="scoring-heading">
          <div class="panel__header">
            <h2 id="scoring-heading">{{ t('about.scoring.title') }}</h2>
          </div>
          <div class="panel__body">
            <p>{{ t('about.scoring.body') }}</p>
          </div>
        </section>

        <section class="panel" aria-labelledby="data-heading">
          <div class="panel__header">
            <h2 id="data-heading">{{ t('about.data.title') }}</h2>
          </div>
          <div class="panel__body">
            <p>{{ t('about.data.body') }}</p>
          </div>
        </section>

        <section class="panel" aria-labelledby="a11y-heading">
          <div class="panel__header">
            <h2 id="a11y-heading">{{ t('about.accessibility.title') }}</h2>
          </div>
          <div class="panel__body">
            <p>{{ t('about.accessibility.body') }}</p>
          </div>
        </section>
      </div>
    </div>

    <p class="about-start">
      <RouterLink :to="{ name: 'museum' }" class="btn btn--primary">
        {{ t('about.start') }}
      </RouterLink>
    </p>
  </div>
</template>

<style scoped>
.about-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 1rem;
  margin-top: 1.75rem;
  align-items: start;
}

.flow-list {
  margin: 0;
  padding: 0.25rem 1rem 1rem 2.5rem;
}

.flow-list li {
  padding-block: 0.5rem;
  border-bottom: 1px solid var(--line);
}

.flow-list li:last-child {
  border-bottom: 0;
}

.flow-list p {
  margin-top: 0.15rem;
}

.about-start {
  margin-top: 1.5rem;
}

@media (max-width: 820px) {
  .about-grid {
    grid-template-columns: 1fr;
  }
}
</style>
