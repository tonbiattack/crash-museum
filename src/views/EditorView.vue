<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { getCase } from '@/cases';
import {
  EDITOR_PREVIEW_ID,
  MAX_CASE_JSON_BYTES,
  parseCaseJson,
  saveEditorCase,
  serializeCase,
} from '@/editor/caseIO';
import type { CaseDefinition } from '@/engine';
import { t } from '@/i18n';
import { localized } from '@/i18n/labels';
import { downloadText } from '@/lib/download';

const router = useRouter();
const raw = ref('');
const errors = ref<string[]>([]);
const definition = ref<CaseDefinition | null>(null);
const importNote = ref<string | null>(null);

const counts = computed(() => {
  if (!definition.value) return null;
  return {
    nodes: definition.value.topology.nodes.length,
    evidence: definition.value.evidence.length,
    actions: definition.value.actions.length,
    faults: definition.value.faults.length,
  };
});

function loadTemplate(): void {
  const template = getCase('db-pool-exhaustion');
  if (!template) return;
  raw.value = serializeCase(template);
  validate();
}

function validate(): void {
  const result = parseCaseJson(raw.value);
  if (result.ok) {
    definition.value = result.definition;
    errors.value = [];
    importNote.value = null;
  } else {
    definition.value = null;
    errors.value = result.errors;
  }
}

async function importFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  importNote.value = null;
  if (!file) return;
  if (file.size > MAX_CASE_JSON_BYTES) {
    errors.value = [t('editor.import.tooLarge')];
    definition.value = null;
    return;
  }
  raw.value = await file.text();
  importNote.value = file.name;
  validate();
  input.value = '';
}

function exportCase(): void {
  if (!definition.value) return;
  downloadText(`${definition.value.id}.json`, 'application/json', serializeCase(definition.value));
}

function playPreview(): void {
  if (!definition.value) return;
  if (!saveEditorCase({ ...definition.value, id: EDITOR_PREVIEW_ID })) {
    errors.value = [t('editor.play.storageFailed')];
    return;
  }
  void router.push({ name: 'play', params: { caseId: EDITOR_PREVIEW_ID } });
}
</script>

<template>
  <div class="container page">
    <header class="page-header">
      <div class="stack stack--tight">
        <h1>{{ t('editor.title') }}</h1>
        <p>{{ t('editor.lead') }}</p>
      </div>
      <RouterLink class="btn btn--ghost" :to="{ name: 'museum' }">{{ t('play.back') }}</RouterLink>
    </header>

    <div class="editor-layout">
      <section class="panel">
        <div class="panel__header">
          <h2>{{ t('editor.input.title') }}</h2>
          <div class="cluster">
            <button type="button" class="btn btn--ghost small" data-testid="editor-template" @click="loadTemplate">
              {{ t('editor.template') }}
            </button>
            <label class="btn btn--ghost small file-button">
              {{ t('editor.import') }}
              <input
                type="file"
                accept="application/json,.json"
                class="file-button__input"
                data-testid="editor-import"
                @change="importFile"
              />
            </label>
          </div>
        </div>
        <div class="panel__body stack stack--tight">
          <p v-if="importNote" class="small muted">{{ t('editor.import.loaded', { file: importNote }) }}</p>
          <label class="field">
            <span class="field__label">{{ t('editor.input.label') }}</span>
            <textarea
              v-model="raw"
              class="input editor-textarea"
              rows="20"
              spellcheck="false"
              data-testid="editor-input"
              :placeholder="t('editor.input.placeholder')"
            ></textarea>
          </label>
          <div class="cluster">
            <button type="button" class="btn btn--primary" data-testid="editor-validate" @click="validate">
              {{ t('editor.validate') }}
            </button>
            <button
              type="button"
              class="btn"
              data-testid="editor-export"
              :disabled="!definition"
              @click="exportCase"
            >
              {{ t('editor.export') }}
            </button>
          </div>
          <div v-if="errors.length" class="panel errors" role="alert" data-testid="editor-errors">
            <div class="panel__body stack stack--tight">
              <h3>{{ t('editor.errors.title') }}</h3>
              <ul class="errors__list">
                <li v-for="message in errors" :key="message">{{ message }}</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section class="panel" data-testid="editor-preview">
        <div class="panel__header">
          <h2>{{ t('editor.preview.title') }}</h2>
        </div>
        <div class="panel__body stack stack--tight">
          <template v-if="definition && counts">
            <h3>{{ localized(definition.title) }}</h3>
            <p class="small muted">{{ localized(definition.subtitle) }}</p>
            <p class="cluster small">
              <span class="badge">{{ t(`category.${definition.category}` as 'category.database') }}</span>
              <span class="badge">{{ t(`difficulty.${definition.difficulty}` as 'difficulty.1') }}</span>
              <span class="badge">{{ t('museum.case.minutes', { minutes: definition.estimatedMinutes }) }}</span>
              <span class="badge">{{ t(`play.source.${definition.sourceType}`) }}</span>
            </p>
            <ul class="preview-counts small">
              <li>{{ t('editor.preview.nodes', { count: counts.nodes }) }}</li>
              <li>{{ t('editor.preview.evidence', { count: counts.evidence }) }}</li>
              <li>{{ t('editor.preview.actions', { count: counts.actions }) }}</li>
              <li>{{ t('editor.preview.faults', { count: counts.faults }) }}</li>
            </ul>
            <p>
              <button type="button" class="btn btn--primary" data-testid="editor-play" @click="playPreview">
                {{ t('editor.play') }}
              </button>
            </p>
            <p class="small muted">{{ t('editor.play.note') }}</p>
          </template>
          <p v-else class="small muted">{{ t('editor.preview.empty') }}</p>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.editor-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(17rem, 1fr);
  gap: 1rem;
  align-items: start;
  margin-top: 1rem;
}

.editor-textarea {
  width: 100%;
  min-height: 22rem;
  font-family: var(--font-mono, monospace);
  font-size: 0.8rem;
  line-height: 1.5;
  resize: vertical;
}

.errors {
  border-color: var(--danger);
}

.errors__list {
  margin: 0;
  padding-left: 1.1rem;
  font-size: 0.85rem;
}

.preview-counts {
  margin: 0;
  padding-left: 1.1rem;
}

.file-button {
  position: relative;
  overflow: hidden;
  cursor: pointer;
}

.file-button__input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

@media (max-width: 900px) {
  .editor-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
