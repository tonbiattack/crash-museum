<script setup lang="ts">
import { computed } from 'vue';

import { getCase } from '@/cases';
import { t } from '@/i18n';
import { localized } from '@/i18n/labels';
import { downloadText } from '@/lib/download';
import { progressRows, runsToCsv, runsToJson } from '@/progress/export';
import { useProgress } from '@/progress/useProgress';

const { progress } = useProgress();
const rows = computed(() => progressRows(progress.value));

function titleFor(caseId: string): string {
  const definition = getCase(caseId);
  return definition ? localized(definition.title) : caseId;
}

function exportJson(): void {
  downloadText('crash-museum-history.json', 'application/json', runsToJson(progress.value));
}

function exportCsv(): void {
  downloadText('crash-museum-history.csv', 'text/csv;charset=utf-8', runsToCsv(progress.value));
}

function dateLabel(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}
</script>

<template>
  <div class="container page">
    <header class="page-header">
      <div class="stack stack--tight">
        <h1>{{ t('history.title') }}</h1>
        <p>{{ t('history.lead') }}</p>
      </div>
      <RouterLink class="btn btn--ghost" :to="{ name: 'museum' }">{{ t('play.back') }}</RouterLink>
    </header>

    <div class="cluster history-actions">
      <button type="button" class="btn" data-testid="history-export-json" @click="exportJson">
        {{ t('history.export.json') }}
      </button>
      <button type="button" class="btn" data-testid="history-export-csv" @click="exportCsv">
        {{ t('history.export.csv') }}
      </button>
    </div>

    <p v-if="rows.length === 0" class="panel panel__body" data-testid="history-empty">
      {{ t('history.empty') }}
    </p>

    <table v-else class="history-table" data-testid="history-table">
      <thead>
        <tr>
          <th scope="col">{{ t('history.column.case') }}</th>
          <th scope="col">{{ t('history.column.attempts') }}</th>
          <th scope="col">{{ t('history.column.best') }}</th>
          <th scope="col">{{ t('history.column.last') }}</th>
          <th scope="col">{{ t('history.column.cleared') }}</th>
          <th scope="col">{{ t('history.column.playedAt') }}</th>
          <th scope="col"><span class="visually-hidden">{{ t('history.column.actions') }}</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.caseId" data-testid="history-row">
          <th scope="row">
            <template v-if="getCase(row.caseId)">
              {{ titleFor(row.caseId) }}
            </template>
            <span v-else class="mono small">{{ row.caseId }}</span>
          </th>
          <td>{{ row.attempts }}</td>
          <td>{{ row.bestScore }} / 100</td>
          <td>{{ row.lastScore }} / 100</td>
          <td>{{ row.cleared ? t('history.cleared') : t('history.notCleared') }}</td>
          <td class="small">{{ dateLabel(row.lastPlayedAt) }}</td>
          <td>
            <RouterLink
              v-if="getCase(row.caseId)"
              class="small"
              :to="{ name: 'play', params: { caseId: row.caseId } }"
            >
              {{ t('history.review') }}
            </RouterLink>
          </td>
        </tr>
      </tbody>
    </table>

    <p class="small muted history-note">{{ t('history.note') }}</p>
  </div>
</template>

<style scoped>
.history-actions {
  margin: 1rem 0;
}

.history-table {
  width: 100%;
  border-collapse: collapse;
  border: 1px solid var(--line);
  background: var(--surface);
}

.history-table th,
.history-table td {
  padding: 0.5rem 0.65rem;
  border-bottom: 1px solid var(--line);
  text-align: left;
  vertical-align: top;
  font-size: 0.88rem;
}

.history-table thead th {
  background: var(--surface-muted, #f4f4f2);
  font-size: 0.8rem;
  white-space: nowrap;
}

.history-table tbody tr:last-child th,
.history-table tbody tr:last-child td {
  border-bottom: 0;
}

.history-note {
  margin-top: 0.75rem;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

@media (max-width: 760px) {
  .history-table {
    display: block;
    overflow-x: auto;
  }
}
</style>
