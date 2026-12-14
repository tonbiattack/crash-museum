import { describe, expect, it } from 'vitest';

import { emptyProgress, recordRun } from '@/progress/progress';
import { progressRows, runsToCsv, runsToJson } from '@/progress/export';

function buildState() {
  let state = emptyProgress();
  state = recordRun(state, 'db-pool-exhaustion', 82, true, '2026-12-01T10:00:00.000Z');
  state = recordRun(state, 'db-pool-exhaustion', 74, true, '2026-12-02T10:00:00.000Z');
  state = recordRun(state, 'meta-bgp-withdrawal', 61, false, '2026-12-03T10:00:00.000Z');
  return state;
}

describe('progress export', () => {
  it('orders rows by last played time', () => {
    const rows = progressRows(buildState());
    expect(rows.map((row) => row.caseId)).toEqual(['meta-bgp-withdrawal', 'db-pool-exhaustion']);
    expect(rows[1]).toMatchObject({ attempts: 2, bestScore: 82, lastScore: 74, cleared: true });
  });

  it('writes JSON with a schema version and an export timestamp', () => {
    const parsed = JSON.parse(runsToJson(buildState()));
    expect(parsed.version).toBe(1);
    expect(typeof parsed.exportedAt).toBe('string');
    expect(parsed.runs).toHaveLength(2);
  });

  it('writes CSV with a header and escaped cells', () => {
    const csv = runsToCsv(buildState());
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('caseId,attempts,bestScore,lastScore,cleared,lastPlayedAt');
    expect(lines[1]).toBe('meta-bgp-withdrawal,1,61,61,false,2026-12-03T10:00:00.000Z');
    expect(lines[2]).toBe('db-pool-exhaustion,2,82,74,true,2026-12-02T10:00:00.000Z');

    const quoted = recordRun(emptyProgress(), 'case,with"comma', 50, false, '2026-12-04T10:00:00.000Z');
    const quotedCsv = runsToCsv(quoted);
    expect(quotedCsv).toContain('"case,with""comma"');
  });

  it('returns only a header for empty progress', () => {
    expect(runsToCsv(emptyProgress()).trim()).toBe(
      'caseId,attempts,bestScore,lastScore,cleared,lastPlayedAt',
    );
  });
});
