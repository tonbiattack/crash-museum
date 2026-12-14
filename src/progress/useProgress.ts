import { ref } from 'vue';

import {
  browserStorage,
  clearProgress,
  emptyProgress,
  readProgress,
  recordRun,
  writeProgress,
  type ProgressState,
} from './progress';

const storage = browserStorage();
const state = ref<ProgressState>(readProgress(storage));

/** Shared, localStorage-backed learning progress. */
export function useProgress() {
  function record(caseId: string, score: number, passed: boolean): void {
    state.value = recordRun(state.value, caseId, score, passed);
    writeProgress(state.value, storage);
  }

  function reset(): void {
    state.value = emptyProgress();
    clearProgress(storage);
  }

  return { progress: state, record, reset };
}
