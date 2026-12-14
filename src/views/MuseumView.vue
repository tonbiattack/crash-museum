<script setup lang="ts">
import { listCases } from '@/cases';
import { t } from '@/i18n';
import { localized } from '@/i18n/labels';

const cases = listCases();
</script>

<template>
  <div class="container page">
    <header class="page-header">
      <div class="stack stack--tight">
        <h1>{{ t('museum.title') }}</h1>
        <p>{{ t('museum.lead') }}</p>
      </div>
    </header>

    <section class="museum-cases" aria-labelledby="cases-heading">
      <h2 id="cases-heading">{{ t('museum.casesHeading') }}</h2>
      <p class="muted small">{{ t('museum.description') }}</p>
      <ul class="case-list">
        <li v-for="definition in cases" :key="definition.id" class="case-card panel" data-testid="case-card">
          <div class="panel__body stack stack--tight">
            <p class="cluster small">
              <span class="badge">{{ t(`category.${definition.category}` as 'category.database') }}</span>
              <span class="badge">{{ t(`difficulty.${definition.difficulty}` as 'difficulty.1') }}</span>
              <span class="badge">{{ t('museum.case.minutes', { minutes: definition.estimatedMinutes }) }}</span>
              <span class="badge" :class="definition.sourceType === 'fictional' ? 'badge--warning' : 'badge--accent'">
                {{ definition.sourceType === 'fictional' ? t('play.source.fictional') : t('play.source.real') }}
              </span>
            </p>
            <h3>
              <RouterLink :to="{ name: 'play', params: { caseId: definition.id } }">
                {{ localized(definition.title) }}
              </RouterLink>
            </h3>
            <p class="small muted">{{ localized(definition.subtitle) }}</p>
            <p>
              <RouterLink
                class="btn"
                :to="{ name: 'play', params: { caseId: definition.id } }"
                :aria-label="`${t('museum.case.open')}: ${localized(definition.title)}`"
              >
                {{ t('museum.case.open') }}
              </RouterLink>
            </p>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.museum-cases {
  margin-top: 1.75rem;
}

.museum-cases > h2 {
  margin-bottom: 0.35rem;
}

.case-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(19rem, 1fr));
  gap: 1rem;
  margin: 1rem 0 0;
  padding: 0;
  list-style: none;
}

.case-card h3 {
  font-size: 1.05rem;
}

.case-card h3 a {
  text-decoration: none;
}
</style>
