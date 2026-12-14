import { describe, expect, it } from 'vitest';

import { runFixture } from '@/engine/fixtures';
import { parseCase } from '@/engine/schema';
import {
  applyAction,
  advanceTime,
  createSimulation,
  diagnose,
  requestHint,
  startInvestigation,
} from '@/engine/simulation';
import { scoreCase } from '@/engine/scoring';
import {
  alternativeFixture,
  intendedFixture,
  mistakeFixture,
  sampleCaseInput,
  sampleFixtures,
} from './fixtures/engine-sample-case';

const def = parseCase(sampleCaseInput);

describe('case fixtures', () => {
  it('resolves the intended solution with a passing score', () => {
    const result = runFixture(def, intendedFixture);
    expect(result.state.phase).toBe('resolved');
    expect(result.score.diagnosisCorrect).toBe(true);
    expect(result.score.total).toBeGreaterThanOrEqual(70);
    expect(result.score.passed).toBe(true);
    expect(result.score.total).toBeLessThanOrEqual(100);
  });

  it('resolves the alternative solution with a passing score', () => {
    const result = runFixture(def, alternativeFixture);
    expect(result.state.phase).toBe('resolved');
    expect(result.score.diagnosisCorrect).toBe(true);
    expect(result.score.passed).toBe(true);
  });

  it('leaves the plausible mistake unresolved and below the pass mark', () => {
    const result = runFixture(def, mistakeFixture);
    expect(result.state.phase).not.toBe('resolved');
    expect(result.score.diagnosisCorrect).toBe(false);
    expect(result.score.passed).toBe(false);
    expect(result.score.total).toBeLessThanOrEqual(69);
    expect(result.score.riskyActions).toContain('flush-cache');
  });

  it.each(sampleFixtures.map((fixture) => [fixture.name, fixture] as const))(
    'matches the declared outcome for %s',
    (_name, fixture) => {
      const result = runFixture(def, fixture);
      const resolved = result.state.phase === 'resolved';
      expect(resolved).toBe(fixture.expect.outcome === 'resolved');
      if (fixture.expect.minScore !== undefined) {
        expect(result.score.total).toBeGreaterThanOrEqual(fixture.expect.minScore);
      }
      if (fixture.expect.maxScore !== undefined) {
        expect(result.score.total).toBeLessThanOrEqual(fixture.expect.maxScore);
      }
    },
  );
});

describe('scoring', () => {
  function perfectRun() {
    let state = startInvestigation(createSimulation(def)).state;
    state = diagnose(state, def, 'pool-leak').state;
    for (const actionId of [
      'read-logs',
      'inspect-pool',
      'inspect-batch-config',
      'raise-pool-limit',
      'enable-pool-alarm',
    ]) {
      state = applyAction(state, def, actionId).state;
    }
    return advanceTime(state, def, 10).state;
  }

  it('awards 100 for diagnosis, all evidence, recovery, time, and prevention', () => {
    const state = perfectRun();
    expect(state.phase).toBe('resolved');
    const score = scoreCase(state, def);
    expect(score.total).toBe(100);
    expect(score.lines.map((line) => line.points)).toEqual([30, 20, 30, 15, 5]);
  });

  it('caps the hint penalty at 10 points from the evidence component', () => {
    let state = startInvestigation(createSimulation(def)).state;
    state = applyAction(state, def, 'read-logs').state;
    state = applyAction(state, def, 'inspect-pool').state;
    state = requestHint(state, def).state;
    state = requestHint(state, def).state;
    state = diagnose(state, def, 'pool-leak').state;
    const score = scoreCase(state, def);
    // 50 of 70 required weight → 14 points, then minus the 10-point cap.
    expect(score.hintPenalty).toBe(10);
    expect(score.lines.find((line) => line.key === 'evidence')?.points).toBe(4);
  });

  it('gives no recovery or impact points when the case fails', () => {
    const failed = advanceTime(startInvestigation(createSimulation(def)).state, def, 600).state;
    const score = scoreCase(failed, def);
    expect(score.total).toBe(0);
    expect(score.passed).toBe(false);
  });
});
