import { z } from 'zod';

export const PROGRESS_KEY = 'crash-museum.progress';
export const PROGRESS_VERSION = 1;

export interface CaseProgress {
  attempts: number;
  bestScore: number;
  lastScore: number;
  cleared: boolean;
  lastPlayedAt: string | null;
}

export interface ProgressState {
  version: typeof PROGRESS_VERSION;
  runs: Record<string, CaseProgress>;
}

const caseProgressSchema = z.object({
  attempts: z.number().int().min(1),
  bestScore: z.number().min(0).max(100),
  lastScore: z.number().min(0).max(100),
  cleared: z.boolean(),
  lastPlayedAt: z.string().nullable().default(null),
});

const progressSchema = z.object({
  version: z.literal(PROGRESS_VERSION),
  runs: z.record(z.string(), caseProgressSchema),
});

export function emptyProgress(): ProgressState {
  return { version: PROGRESS_VERSION, runs: {} };
}

/**
 * Parse a stored payload. Anything unreadable, malformed, or from another
 * version falls back to an empty progress instead of failing the app.
 */
export function parseProgress(raw: string | null): ProgressState {
  if (!raw) return emptyProgress();
  try {
    const parsed = progressSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'setItem' | 'removeItem'>;

export function browserStorage(): Storage | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readProgress(storage: ReadStorage | undefined): ProgressState {
  if (!storage) return emptyProgress();
  try {
    return parseProgress(storage.getItem(PROGRESS_KEY));
  } catch {
    return emptyProgress();
  }
}

export function writeProgress(state: ProgressState, storage: WriteStorage | undefined): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PROGRESS_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress(storage: WriteStorage | undefined): void {
  try {
    storage?.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore storage failures: progress is a convenience, not a requirement.
  }
}

export function recordRun(
  state: ProgressState,
  caseId: string,
  score: number,
  passed: boolean,
  playedAt: string = new Date().toISOString(),
): ProgressState {
  const previous = state.runs[caseId];
  return {
    version: PROGRESS_VERSION,
    runs: {
      ...state.runs,
      [caseId]: {
        attempts: (previous?.attempts ?? 0) + 1,
        bestScore: Math.max(previous?.bestScore ?? 0, score),
        lastScore: score,
        cleared: Boolean(previous?.cleared) || passed,
        lastPlayedAt: playedAt,
      },
    },
  };
}
