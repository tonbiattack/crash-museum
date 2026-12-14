import { describe, expect, it } from 'vitest';

import { getCase } from '@/cases';
import {
  advanceTime,
  applyAction,
  buildReview,
  createSimulation,
  diagnose,
  requestHint,
  scoreCase,
  startInvestigation,
  type CaseDefinition,
  type SimState,
} from '@/engine';

const dbPoolCase = getCase('db-pool-exhaustion') as CaseDefinition;

function started(def: CaseDefinition = dbPoolCase): SimState {
  return startInvestigation(createSimulation(def)).state;
}

function play(def: CaseDefinition, actionIds: readonly string[], diagnoseWith = true): SimState {
  let state = started(def);
  for (const actionId of actionIds) {
    const result = applyAction(state, def, actionId);
    if (result.error) throw new Error(`${actionId}: ${result.error}`);
    state = result.state;
  }
  if (diagnoseWith) {
    state = diagnose(state, def, 'connection-leak').state;
  }
  return state;
}

function finish(def: CaseDefinition, state: SimState): SimState {
  return advanceTime(state, def, 10).state;
}

describe('scoreCase', () => {
  it('awards 100 for a complete, prompt run with prevention', () => {
    const def = dbPoolCase;
    const state = finish(
      def,
      play(def, ['read-app-logs', 'inspect-pool', 'inspect-batch', 'add-pool-alarm', 'stop-batch']),
    );

    expect(state.phase).toBe('resolved');
    const score = scoreCase(state, def);
    expect(score.total).toBe(100);
    expect(score.passed).toBe(true);
    expect(score.lines.map((line) => line.points)).toEqual([30, 20, 30, 15, 5]);
  });

  it('scores zero for a timeout failure', () => {
    const def = dbPoolCase;
    const state = advanceTime(started(def), def, def.limits.maxSeconds).state;

    expect(state.phase).toBe('failed');
    expect(state.failureReason).toBe('timeout');
    const score = scoreCase(state, def);
    expect(score.total).toBe(0);
    expect(score.passed).toBe(false);
    expect(score.lines.every((line) => line.points === 0)).toBe(true);
  });

  it('scales impact points down with time and keeps a one-third floor', () => {
    const def = dbPoolCase;
    const base = started(def);
    const resolved = (virtualTime: number): SimState => ({
      ...base,
      phase: 'resolved',
      virtualTime,
    });

    expect(scoreCase(resolved(def.limits.parSeconds), def).lines[3]?.points).toBe(15);
    expect(scoreCase(resolved(def.limits.maxSeconds), def).lines[3]?.points).toBe(5);
    const mid = (def.limits.parSeconds + def.limits.maxSeconds) / 2;
    const midPoints = scoreCase(resolved(mid), def).lines[3]?.points ?? 0;
    expect(midPoints).toBeGreaterThan(5);
    expect(midPoints).toBeLessThan(15);
  });

  it('caps the hint penalty at 10 evidence points', () => {
    const def = dbPoolCase;
    let state = started(def);
    state = requestHint(state, def).state;
    state = requestHint(state, def).state;
    state = requestHint(state, def).state;
    state = play(def, ['read-app-logs', 'inspect-pool', 'inspect-batch'], false);
    state = { ...state, hintsUsed: ['hint-1', 'hint-2', 'hint-3'], costs: { actions: 3, hints: 30 } };

    const score = scoreCase(state, def);
    expect(score.hintPenalty).toBe(10);
    expect(score.lines[1]?.points).toBe(10);
  });

  it('accepts a rollback as an alternative route to recovery', () => {
    const def = dbPoolCase;
    const rollback = finish(
      def,
      play(def, ['read-app-logs', 'inspect-pool', 'inspect-batch', 'rollback-batch']),
    );
    const stop = finish(
      def,
      play(def, ['read-app-logs', 'inspect-pool', 'inspect-batch', 'stop-batch']),
    );

    expect(rollback.phase).toBe('resolved');
    expect(stop.phase).toBe('resolved');
    expect(scoreCase(rollback, def).passed).toBe(true);
    expect(scoreCase(rollback, def).total).toBe(scoreCase(stop, def).total);
  });
});

describe('buildReview', () => {
  it('lists the timeline, missed evidence, and alternatives', () => {
    const def = dbPoolCase;
    const state = finish(
      def,
      play(def, ['read-app-logs', 'inspect-pool', 'inspect-batch', 'stop-batch']),
    );

    const review = buildReview(state, def);
    expect(review.score.total).toBeGreaterThan(0);
    expect(review.timeline.map((entry) => entry.kind)).toEqual([
      'action',
      'action',
      'action',
      'action',
      'diagnosis',
    ]);
    expect(review.timeline.at(-1)?.ref).toBe('connection-leak');
    expect(review.missedEvidence.map((evidence) => evidence.id)).toContain('ev-cache-metrics');
    expect(review.pendingObjectives.map((objective) => objective.id)).toContain('obj-prevent');
    expect(review.activeFaults).toEqual([]);
    expect(review.explanations.alternatives.length).toBeGreaterThan(0);
    expect(review.failureReason).toBeNull();
  });

  it('describes why a failed run ended', () => {
    const def = dbPoolCase;
    const afterAction = play(def, ['read-app-logs'], false);
    const state = advanceTime(afterAction, def, def.limits.maxSeconds).state;

    const review = buildReview(state, def);
    expect(review.failureReason).toBe('timeout');
    expect(review.score.passed).toBe(false);
    expect(review.timeline.length).toBeGreaterThan(0);
  });

  it('starts a fresh run from a finished state', () => {
    const def = dbPoolCase;
    const finished = finish(
      def,
      play(def, ['read-app-logs', 'inspect-batch', 'stop-batch']),
    );
    const retry = createSimulation(def);

    expect(finished.phase).toBe('resolved');
    expect(retry.phase).toBe('briefing');
    expect(retry.virtualTime).toBe(0);
    expect(retry.actionHistory).toEqual([]);
  });
});
