<script setup lang="ts">
import { computed } from 'vue';

import type { Diagnosis } from '@/engine/types';
import { t } from '@/i18n';
import { localized } from '@/i18n/labels';

const props = defineProps<{
  diagnosis: Diagnosis;
  selected: string | null;
  disabled: boolean;
}>();

const emit = defineEmits<{ diagnose: [candidateId: string] }>();

const model = defineModel<string | null>('candidate', { default: null });

const selectedLabel = computed(() => {
  const candidate = props.diagnosis.candidates.find((item) => item.id === model.value);
  return candidate ? localized(candidate.label) : '';
});
</script>

<template>
  <div class="diagnosis">
    <p class="small muted">{{ t('play.diagnosis.lead') }}</p>
    <fieldset class="diagnosis__fieldset" :disabled="disabled">
      <legend class="visually-hidden">{{ t('play.diagnosis.title') }}</legend>
      <label
        v-for="candidate in props.diagnosis.candidates"
        :key="candidate.id"
        class="diagnosis__option"
        :class="{ 'diagnosis__option--selected': selected === candidate.id }"
      >
        <input
          v-model="model"
          type="radio"
          name="diagnosis"
          :value="candidate.id"
          :data-testid="`diagnosis-option-${candidate.id}`"
          :disabled="disabled"
        />
        <span>{{ localized(candidate.label) }}</span>
      </label>
    </fieldset>
    <p v-if="disabled" class="small muted">{{ t('play.diagnosis.locked') }}</p>
    <p v-else-if="selectedLabel" class="small" data-testid="diagnosis-current">
      {{ t('play.diagnosis.selected', { cause: selectedLabel }) }}
    </p>
    <button
      type="button"
      class="btn btn--primary"
      data-testid="diagnosis-submit"
      :disabled="disabled || !model"
      @click="model && emit('diagnose', model)"
    >
      {{ t('play.diagnosis.submit') }}
    </button>
  </div>
</template>

<style scoped>
.diagnosis {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.diagnosis__fieldset {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  border: 0;
  margin: 0;
  padding: 0;
}

.diagnosis__option {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  padding: 0.35rem 0.5rem;
  cursor: pointer;
}

.diagnosis__option--selected {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.diagnosis__option input {
  accent-color: var(--accent);
}
</style>
