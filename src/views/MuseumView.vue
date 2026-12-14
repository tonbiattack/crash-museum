<script setup lang="ts">
import { computed, ref } from 'vue';

import { listCases } from '@/cases';
import type { CaseDefinition, Category, SourceType } from '@/engine';
import { t } from '@/i18n';
import { localized } from '@/i18n/labels';
import { useProgress } from '@/progress/useProgress';

const cases = listCases();
const { progress, reset } = useProgress();

const query = ref('');
const category = ref<'all' | Category>('all');
const difficulty = ref<'all' | '1' | '2' | '3'>('all');
const source = ref<'all' | SourceType>('all');
const resetConfirmOpen = ref(false);

const categories = computed(() => [...new Set(cases.map((definition) => definition.category))]);
const difficultyLevels = ['1', '2', '3'] as const;

const filteredCases = computed(() => {
  const needle = query.value.trim().toLowerCase();
  return cases.filter((definition) => {
    if (category.value !== 'all' && definition.category !== category.value) return false;
    if (difficulty.value !== 'all' && String(definition.difficulty) !== difficulty.value) return false;
    if (source.value !== 'all' && definition.sourceType !== source.value) return false;
    if (!needle) return true;
    const haystack = [
      definition.title.ja,
      definition.title.en,
      definition.subtitle.ja,
      definition.subtitle.en,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });
});

function progressLabel(definition: CaseDefinition): string {
  const run = progress.value.runs[definition.id];
  if (!run) return t('museum.progress.none');
  if (run.cleared) return t('museum.progress.cleared', { score: run.bestScore });
  return t('museum.progress.attempted', { score: run.bestScore, attempts: run.attempts });
}

function confirmReset(): void {
  reset();
  resetConfirmOpen.value = false;
}
</script>

<template>
  <div class="container page">
    <header class="page-header">
      <div class="stack stack--tight">
        <h1>{{ t('museum.title') }}</h1>
        <p>{{ t('museum.lead') }}</p>
      </div>
      <button
        type="button"
        class="btn btn--ghost"
        data-testid="progress-reset"
        @click="resetConfirmOpen = true"
      >
        {{ t('museum.progress.reset') }}
      </button>
    </header>

    <section v-if="resetConfirmOpen" class="panel confirm" role="alertdialog" aria-labelledby="progress-reset-title">
      <div class="panel__body stack stack--tight">
        <h2 id="progress-reset-title">{{ t('museum.progress.reset') }}</h2>
        <p class="small">{{ t('museum.progress.confirm') }}</p>
        <div class="cluster">
          <button type="button" class="btn btn--danger" data-testid="progress-reset-confirm" @click="confirmReset">
            {{ t('museum.progress.action') }}
          </button>
          <button type="button" class="btn" @click="resetConfirmOpen = false">
            {{ t('museum.progress.cancel') }}
          </button>
        </div>
      </div>
    </section>

    <section class="museum-cases" aria-labelledby="cases-heading">
      <h2 id="cases-heading">{{ t('museum.casesHeading') }}</h2>
      <p class="muted small">{{ t('museum.description') }}</p>

      <div class="filters panel">
        <div class="panel__body filters__body">
          <div class="field">
            <label for="case-search" class="field__label">{{ t('museum.search.label') }}</label>
            <input
              id="case-search"
              v-model="query"
              type="search"
              class="input"
              :placeholder="t('museum.search.placeholder')"
              data-testid="case-search"
            />
          </div>
          <div class="field">
            <label for="case-category" class="field__label">{{ t('museum.filter.category') }}</label>
            <select id="case-category" v-model="category" class="input" data-testid="filter-category">
              <option value="all">{{ t('museum.filter.all') }}</option>
              <option v-for="value in categories" :key="value" :value="value">
                {{ t(`category.${value}`) }}
              </option>
            </select>
          </div>
          <div class="field">
            <label for="case-difficulty" class="field__label">{{ t('museum.filter.difficulty') }}</label>
            <select id="case-difficulty" v-model="difficulty" class="input" data-testid="filter-difficulty">
              <option value="all">{{ t('museum.filter.all') }}</option>
              <option v-for="level in difficultyLevels" :key="level" :value="level">
                {{ t(`difficulty.${level}`) }}
              </option>
            </select>
          </div>
          <div class="field">
            <label for="case-source" class="field__label">{{ t('museum.filter.source') }}</label>
            <select id="case-source" v-model="source" class="input" data-testid="filter-source">
              <option value="all">{{ t('museum.filter.all') }}</option>
              <option value="real">{{ t('play.source.real') }}</option>
              <option value="fictional">{{ t('play.source.fictional') }}</option>
            </select>
          </div>
        </div>
      </div>

      <p class="small muted" aria-live="polite" data-testid="case-count">
        {{ t(filteredCases.length === 1 ? 'museum.results.one' : 'museum.results.other', { count: filteredCases.length }) }}
      </p>

      <p v-if="filteredCases.length === 0" class="panel panel__body" data-testid="case-filter-empty">
        {{ t('museum.filteredEmpty') }}
      </p>

      <ul class="case-list">
        <li v-for="definition in filteredCases" :key="definition.id" class="case-card panel" data-testid="case-card">
          <div class="panel__body stack stack--tight">
            <p class="cluster small">
              <span class="badge">{{ t(`category.${definition.category}`) }}</span>
              <span class="badge">{{ t(`difficulty.${definition.difficulty}`) }}</span>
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
            <p
              class="small progress-badge"
              :class="{ 'progress-badge--cleared': progress.runs[definition.id]?.cleared }"
              :data-testid="`case-progress-${definition.id}`"
            >
              {{ progressLabel(definition) }}
            </p>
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

.filters {
  margin-top: 1rem;
}

.filters__body {
  display: grid;
  grid-template-columns: minmax(14rem, 2fr) repeat(3, minmax(8rem, 1fr));
  gap: 0.75rem 1rem;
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

.progress-badge {
  color: var(--color-muted);
}

.progress-badge--cleared {
  color: var(--color-success, #1d6b3a);
  font-weight: 600;
}

@media (max-width: 760px) {
  .filters__body {
    grid-template-columns: 1fr;
  }
}
</style>
