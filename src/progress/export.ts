import type { ProgressState } from './progress';

/** Learning-history export. Both formats are plain text built from progress. */

export interface RunRow {
  caseId: string;
  attempts: number;
  bestScore: number;
  lastScore: number;
  cleared: boolean;
  lastPlayedAt: string | null;
}

export function progressRows(state: ProgressState): RunRow[] {
  return Object.entries(state.runs)
    .map(([caseId, run]) => ({
      caseId,
      attempts: run.attempts,
      bestScore: run.bestScore,
      lastScore: run.lastScore,
      cleared: run.cleared,
      lastPlayedAt: run.lastPlayedAt,
    }))
    .sort((left, right) => (right.lastPlayedAt ?? '').localeCompare(left.lastPlayedAt ?? ''));
}

export function runsToJson(state: ProgressState): string {
  return JSON.stringify(
    {
      version: state.version,
      exportedAt: new Date().toISOString(),
      runs: progressRows(state),
    },
    null,
    2,
  );
}

function csvCell(value: string | number | boolean | null): string {
  const text = value === null ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function runsToCsv(state: ProgressState): string {
  const header = ['caseId', 'attempts', 'bestScore', 'lastScore', 'cleared', 'lastPlayedAt'];
  const lines = [header.join(',')];
  for (const row of progressRows(state)) {
    lines.push(
      [
        csvCell(row.caseId),
        csvCell(row.attempts),
        csvCell(row.bestScore),
        csvCell(row.lastScore),
        csvCell(row.cleared),
        csvCell(row.lastPlayedAt),
      ].join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}
