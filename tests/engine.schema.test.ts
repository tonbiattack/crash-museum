import { describe, expect, it } from 'vitest';

import { findCaseErrors, parseCase, validateCase } from '@/engine/schema';
import { sampleCaseInput } from './fixtures/engine-sample-case';

type Json = Record<string, unknown>;

function copy(): Json {
  return JSON.parse(JSON.stringify(sampleCaseInput)) as Json;
}

function rows(input: Json, key: string): Array<Record<string, unknown>> {
  return input[key] as Array<Record<string, unknown>>;
}

function firstRow(input: Json, key: string): Record<string, unknown> {
  const row = rows(input, key)[0];
  if (!row) throw new Error(`fixture has no ${key}`);
  return row;
}

describe('case schema', () => {
  it('accepts the sample case', () => {
    const parsed = parseCase(sampleCaseInput);
    expect(parsed.id).toBe('sample-db-pool');
    expect(parsed.actions).toHaveLength(8);
    expect(findCaseErrors(parsed)).toEqual([]);
  });

  it('rejects duplicate ids', () => {
    const input = copy();
    rows(input, 'evidence').push({ ...firstRow(input, 'evidence'), id: 'app-logs' });
    const result = validateCase(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('\n')).toContain('duplicate evidence id "app-logs"');
  });

  it('rejects edges that point at unknown nodes', () => {
    const input = copy();
    (input.topology as Json & { edges: unknown[] }).edges.push({
      from: 'client',
      to: 'ghost',
      kind: 'request',
    });
    const result = validateCase(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('\n')).toContain('edge to unknown node "ghost"');
  });

  it('rejects a case without exactly one root cause', () => {
    const input = copy();
    for (const fault of rows(input, 'faults')) fault.rootCause = false;
    const result = validateCase(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('\n')).toContain('expected exactly one root-cause fault');
  });

  it('rejects unresolved references', () => {
    const input = copy();
    rows(input, 'actions')[0]!.stopsFaults = ['ghost-fault'];
    rows(input, 'actions')[1]!.requiresEvidence = ['ghost-evidence'];
    rows(input, 'hints').push({ ...firstRow(input, 'hints') });
    const result = validateCase(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors.join('\n');
      expect(errors).toContain('unknown fault "ghost-fault"');
      expect(errors).toContain('unknown evidence "ghost-evidence"');
      expect(errors).toContain('duplicate hint id "hint-logs"');
    }
  });

  it('rejects a case where no evidence counts toward the score', () => {
    const input = copy();
    for (const evidence of rows(input, 'evidence')) evidence.required = false;
    const result = validateCase(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('\n')).toContain('at least one evidence entry must be required');
  });

  it('rejects a fault that is neither initial nor started by an action', () => {
    const input = copy();
    rows(input, 'faults').push({
      ...rows(input, 'faults')[2],
      id: 'orphan-fault',
      initial: false,
    });
    const result = validateCase(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('\n')).toContain('fault "orphan-fault" is neither initial');
  });

  it('rejects an unreachable recovery metric and a bad limit order', () => {
    const input = copy();
    input.recovery = { target: 'ghost-metric', comparator: 'at-least', threshold: 1, holdSeconds: 0 };
    input.limits = { maxSeconds: 120, parSeconds: 300 };
    const result = validateCase(input);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const errors = result.errors.join('\n');
      expect(errors).toContain('rule targets unknown metric "ghost-metric"');
      expect(errors).toContain('limits.parSeconds must not exceed limits.maxSeconds');
    }
  });

  it('reports shape problems with the field path', () => {
    const input = copy();
    input.category = 'mystery';
    const result = validateCase(input);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('\n')).toContain('category');
  });

  it('accepts dated sources for real incidents and rejects malformed dates', () => {
    const input = copy();
    input.sourceType = 'real';
    input.sources = [
      {
        label: { ja: '公式ポストモーテム', en: 'Official postmortem' },
        url: 'https://example.com/postmortem',
        kind: 'postmortem',
        incidentAt: '2021-10-04',
        publishedAt: '2021-10-05',
        confirmedAt: '2026-12-14',
        note: { ja: '数値は教材用です。', en: 'Numbers are for teaching.' },
      },
    ];
    const parsed = parseCase(input);
    expect(parsed.sources[0]?.publishedAt).toBe('2021-10-05');

    const broken = copy();
    broken.sources = [
      { label: { ja: '出典', en: 'Source' }, kind: 'article', incidentAt: '2021/10/04' },
    ];
    const result = validateCase(broken);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join('\n')).toContain('incidentAt');
  });
});
