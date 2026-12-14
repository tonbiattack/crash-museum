import { describe, expect, it } from 'vitest';

import {
  advanceTime,
  applyAction,
  createSimulation,
  diagnose,
  requestHint,
  startInvestigation,
  availableActions,
  actionAvailability,
} from '@/engine/simulation';
import { createRng } from '@/engine/rng';
import { scoreCase } from '@/engine/scoring';
import { parseCase } from '@/engine/schema';
import { sampleCaseInput } from './fixtures/engine-sample-case';

const def = parseCase(sampleCaseInput);

function started() {
  return startInvestigation(createSimulation(def)).state;
}

describe('simulation', () => {
  it('starts in the briefing with the declared metrics and faults', () => {
    const state = createSimulation(def);
    expect(state.phase).toBe('briefing');
    expect(state.virtualTime).toBe(0);
    expect(state.health).toBe(82);
    expect(state.metrics.latency).toBe(240);
    expect(state.activeFaults).toEqual(['pool-leak', 'noisy-cache']);
    expect(state.discoveredEvidence).toEqual([]);
  });

  it('refuses actions before the briefing is dismissed', () => {
    const result = applyAction(createSimulation(def), def, 'read-logs');
    expect(result.error).toBe('not-active');
  });

  it('reveals evidence and charges the action time', () => {
    const result = applyAction(started(), def, 'read-logs');
    expect(result.error).toBeUndefined();
    expect(result.state.virtualTime).toBe(20);
    expect(result.state.discoveredEvidence).toEqual(['app-logs']);
    expect(result.state.activeFaults).toEqual(['pool-leak', 'noisy-cache']);
    // Fault drift lands before the action's result.
    expect(result.state.health).toBeLessThan(82);
    expect(result.events.some((event) => event.type === 'evidence')).toBe(true);
  });

  it('locks actions until their evidence is found', () => {
    const state = started();
    expect(actionAvailability(state, def, 'inspect-pool')).toBe('locked');
    const blocked = applyAction(state, def, 'inspect-pool');
    expect(blocked.error).toBe('locked');
    expect(blocked.state).toBe(state);

    const unlocked = applyAction(state, def, 'read-logs').state;
    expect(actionAvailability(unlocked, def, 'inspect-pool')).toBe('available');
    expect(availableActions(unlocked, def).map((action) => action.id)).toContain('inspect-pool');
  });

  it('enforces one-shot actions', () => {
    const first = applyAction(started(), def, 'read-logs').state;
    const second = applyAction(first, def, 'read-logs');
    expect(second.error).toBe('action-exhausted');
    expect(actionAvailability(first, def, 'read-logs')).toBe('exhausted');
  });

  it('records the diagnosis and completes the objective', () => {
    const result = diagnose(started(), def, 'pool-leak');
    expect(result.state.suspectedCause).toBe('pool-leak');
    expect(result.state.completedObjectives).toContain('identify-cause');
    expect(scoreCase(result.state, def).lines[0]?.points).toBe(30);
  });

  it('rejects an unknown diagnosis candidate', () => {
    const result = diagnose(started(), def, 'ghost');
    expect(result.error).toBe('unknown-action');
  });

  it('resolves after the recovery condition holds long enough', () => {
    let state = started();
    for (const actionId of ['read-logs', 'inspect-pool', 'raise-pool-limit']) {
      state = applyAction(state, def, actionId).state;
    }
    expect(state.activeFaults).toContain('pool-leak');
    expect(state.health).toBeGreaterThanOrEqual(90);

    const held = advanceTime(state, def, 10);
    expect(held.state.phase).toBe('resolved');
    expect(held.state.completedObjectives).toContain('restore-service');
    expect(held.events.some((event) => event.type === 'recovered')).toBe(true);
  });

  it('stops faults and drains the pool on failover', () => {
    const state = applyAction(started(), def, 'failover-db').state;
    expect(state.activeFaults).toEqual([]);
    expect(state.metrics['db-connections']).toBeLessThanOrEqual(220);
    expect(state.health).toBe(100);
    expect(state.phase).toBe('mitigating');
  });

  it('fails when a fatal metric is crossed', () => {
    const state = createSimulation(def);
    const fatal = { ...def, failure: { target: 'health', comparator: 'at-most' as const, threshold: 99, holdSeconds: 0 } };
    const result = advanceTime({ ...state, phase: 'investigating' as const }, fatal, 60);
    expect(result.state.phase).toBe('failed');
    expect(result.state.failureReason).toBe('fatal-metric');
  });

  it('fails at the time limit', () => {
    const result = advanceTime(started(), def, def.limits.maxSeconds);
    expect(result.state.phase).toBe('failed');
    expect(result.state.failureReason).toBe('timeout');
  });

  it('applies risky actions that start a new fault', () => {
    const state = applyAction(started(), def, 'flush-cache').state;
    expect(state.activeFaults).toContain('cache-stampede');
    expect(state.phase).toBe('mitigating');
  });

  it('hands out hints once each and records the penalty', () => {
    const first = requestHint(started(), def);
    expect(first.hint?.id).toBe('hint-logs');
    expect(first.state.costs.hints).toBe(5);

    const second = requestHint(first.state, def);
    expect(second.hint?.id).toBe('hint-db');

    const third = requestHint(second.state, def);
    expect(third.error).toBe('hints-exhausted');
  });

  it('is deterministic for the same seed and actions', () => {
    const run = () => {
      let state = started();
      for (const actionId of ['read-logs', 'inspect-pool', 'inspect-batch-config']) {
        state = applyAction(state, def, actionId).state;
      }
      return state;
    };
    expect(run()).toEqual(run());
  });

  it('derives the same numbers from a seeded generator', () => {
    const a = createRng(def.seed);
    const b = createRng(def.seed);
    const values = Array.from({ length: 5 }, () => a.next());
    expect(values).toEqual(Array.from({ length: 5 }, () => b.next()));
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});
