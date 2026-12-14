import { describe, expect, it } from 'vitest';

import {
  PROGRESS_KEY,
  clearProgress,
  emptyProgress,
  parseProgress,
  readProgress,
  recordRun,
  writeProgress,
} from '@/progress/progress';

function memoryStorage(initial: string | null = null) {
  let value = initial;
  return {
    getItem: (_key: string) => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
    removeItem: () => {
      value = null;
    },
    raw: () => value,
  };
}

describe('learning progress storage', () => {
  it('starts empty when nothing is stored', () => {
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(readProgress(memoryStorage())).toEqual(emptyProgress());
  });

  it('records the first run', () => {
    const state = recordRun(emptyProgress(), 'db-pool-exhaustion', 80, false, '2026-01-02T03:04:05Z');
    expect(state.runs['db-pool-exhaustion']).toEqual({
      attempts: 1,
      bestScore: 80,
      lastScore: 80,
      cleared: false,
      lastPlayedAt: '2026-01-02T03:04:05Z',
    });
  });

  it('keeps the best score and accumulates attempts', () => {
    const first = recordRun(emptyProgress(), 'case-a', 70, false);
    const second = recordRun(first, 'case-a', 95, true);
    const third = recordRun(second, 'case-a', 40, false);
    expect(third.runs['case-a']).toMatchObject({
      attempts: 3,
      bestScore: 95,
      lastScore: 40,
      cleared: true,
    });
  });

  it('treats a passing retry as cleared even after a failure', () => {
    const failed = recordRun(emptyProgress(), 'case-a', 30, false);
    const passed = recordRun(failed, 'case-a', 60, true);
    expect(passed.runs['case-a']?.cleared).toBe(true);
  });

  it('round-trips through versioned storage', () => {
    const storage = memoryStorage();
    const state = recordRun(emptyProgress(), 'case-b', 100, true);
    expect(writeProgress(state, storage)).toBe(true);
    expect(storage.getItem(PROGRESS_KEY)).toContain('"version":1');
    expect(readProgress(storage)).toEqual(state);
  });

  it('resets to empty when the payload is not JSON', () => {
    expect(parseProgress('{broken')).toEqual(emptyProgress());
  });

  it('resets to empty when the payload has an unknown version', () => {
    const payload = JSON.stringify({ version: 2, runs: {} });
    expect(parseProgress(payload)).toEqual(emptyProgress());
  });

  it('resets to empty when a stored run has the wrong shape', () => {
    const payload = JSON.stringify({
      version: 1,
      runs: { 'case-a': { attempts: 'many', bestScore: 1, lastScore: 1, cleared: true } },
    });
    expect(parseProgress(payload)).toEqual(emptyProgress());
  });

  it('clears the stored key on reset', () => {
    const storage = memoryStorage(JSON.stringify(recordRun(emptyProgress(), 'case-a', 90, true)));
    clearProgress(storage);
    expect(storage.raw()).toBeNull();
    expect(readProgress(storage)).toEqual(emptyProgress());
  });

  it('accepts a run saved without lastPlayedAt', () => {
    const payload = JSON.stringify({
      version: 1,
      runs: { 'case-a': { attempts: 1, bestScore: 50, lastScore: 50, cleared: false } },
    });
    expect(parseProgress(payload).runs['case-a']).toMatchObject({ bestScore: 50, lastPlayedAt: null });
  });
});
