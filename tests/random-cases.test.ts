import { describe, expect, it } from 'vitest';

import { getCase, resolveCase } from '@/cases';
import {
  dailySeed,
  generateRandomCase,
  isValidSeed,
  newSeed,
  seedFromCaseId,
} from '@/cases/random';
import {
  advanceTime,
  applyAction,
  createSimulation,
  diagnose,
  parseCase,
  scoreCase,
  startInvestigation,
  type SimState,
} from '@/engine';

const INTENDED_ACTIONS = ['read-app-logs', 'inspect-pool', 'inspect-batch', 'raise-pool', 'stop-batch'];

function playSeed(seed: string): SimState {
  const definition = generateRandomCase(seed);
  let state = startInvestigation(createSimulation(definition)).state;
  for (const actionId of INTENDED_ACTIONS) {
    const result = applyAction(state, definition, actionId);
    expect(result.error, `${seed}: action ${actionId}`).toBeUndefined();
    state = result.state;
  }
  state = diagnose(state, definition, 'connection-leak').state;
  state = advanceTime(state, definition, 10).state;
  return state;
}

const seeds = Array.from({ length: 120 }, (_, index) => `seed-${index}`);

describe('random cases', () => {
  it('is deterministic for the same seed and differs between seeds', () => {
    for (const seed of seeds.slice(0, 20)) {
      const first = generateRandomCase(seed);
      const second = generateRandomCase(seed);
      expect(JSON.stringify(second)).toBe(JSON.stringify(first));
      expect(first.id).toBe(`random-${seed}`);
    }
    const signatures = new Set(
      seeds.slice(0, 20).map((seed) => {
        const definition = generateRandomCase(seed);
        return JSON.stringify([
          definition.title.ja,
          definition.estimatedMinutes,
          definition.difficulty,
          definition.briefing.ja,
        ]);
      }),
    );
    expect(signatures.size).toBeGreaterThan(3);
  });

  it('always passes schema validation with a single root cause and an other option', () => {
    for (const seed of seeds) {
      const definition = generateRandomCase(seed);
      expect(() => parseCase(definition)).not.toThrow();
      expect(definition.faults.filter((fault) => fault.rootCause)).toHaveLength(1);
      expect(definition.diagnosis.candidates.some((candidate) => candidate.id === 'other')).toBe(true);
      expect(definition.difficulty).toBeGreaterThanOrEqual(1);
      expect(definition.difficulty).toBeLessThanOrEqual(3);
      expect(definition.estimatedMinutes).toBeGreaterThanOrEqual(5);
      expect(definition.estimatedMinutes).toBeLessThanOrEqual(20);
    }
  });

  it('is always solvable through the intended path and scores a pass', () => {
    for (const seed of seeds) {
      const state = playSeed(seed);
      const definition = generateRandomCase(seed);
      expect(state.phase, seed).toBe('resolved');
      expect(state.completedObjectives, seed).toEqual(
        expect.arrayContaining(['obj-diagnose', 'obj-recover']),
      );
      const score = scoreCase(state, definition);
      expect(score.passed, seed).toBe(true);
      expect(score.diagnosisCorrect, seed).toBe(true);
    }
  });

  it('keeps the intended path inside the time limit', () => {
    for (const seed of seeds) {
      const definition = generateRandomCase(seed);
      const cost = INTENDED_ACTIONS.reduce((total, actionId) => {
        const action = definition.actions.find((candidate) => candidate.id === actionId);
        if (!action) throw new Error(`${seed}: missing ${actionId}`);
        return total + action.costSeconds;
      }, 0);
      expect(cost, seed).toBeLessThan(definition.limits.maxSeconds);
    }
  });
});

describe('seed handling', () => {
  it('accepts short safe seeds and rejects the rest', () => {
    expect(isValidSeed('alpha-42')).toBe(true);
    expect(isValidSeed('2026-12-14')).toBe(true);
    expect(isValidSeed('')).toBe(false);
    expect(isValidSeed('a'.repeat(33))).toBe(false);
    expect(isValidSeed('bad seed')).toBe(false);
    expect(isValidSeed('bad/seed')).toBe(false);
  });

  it('round-trips the seed through a case id', () => {
    expect(seedFromCaseId('random-alpha-42')).toBe('alpha-42');
    expect(seedFromCaseId('random-bad seed')).toBeUndefined();
    expect(seedFromCaseId('db-pool-exhaustion')).toBeUndefined();
  });

  it('generates distinct, valid seeds', () => {
    const generated = new Set(Array.from({ length: 10 }, () => newSeed()));
    expect(generated.size).toBeGreaterThan(5);
    for (const seed of generated) expect(isValidSeed(seed)).toBe(true);
  });

  it('derives a local daily seed', () => {
    expect(dailySeed(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(dailySeed(new Date(2026, 11, 14, 0, 0))).toBe('2026-12-14');
  });
});

describe('resolveCase', () => {
  it('resolves registered and generated cases from a route id', () => {
    expect(resolveCase('db-pool-exhaustion')?.id).toBe('db-pool-exhaustion');
    const random = resolveCase('random-alpha-42');
    expect(random?.id).toBe('random-alpha-42');
    expect(JSON.stringify(random)).toBe(JSON.stringify(generateRandomCase('alpha-42')));
    expect(getCase('random-alpha-42')).toBeUndefined();
  });

  it('rejects malformed random ids', () => {
    expect(resolveCase('random-')).toBeUndefined();
    expect(resolveCase('random-bad seed')).toBeUndefined();
    expect(resolveCase('random-' + 'a'.repeat(33))).toBeUndefined();
    expect(resolveCase('missing-case')).toBeUndefined();
  });
});
