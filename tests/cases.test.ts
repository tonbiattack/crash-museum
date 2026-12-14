import { describe, expect, it } from 'vitest';

import { caseRegistry, getCase, listCases } from '@/cases';
import {
  activeFaults,
  advanceTime,
  applyAction,
  createSimulation,
  diagnose,
  scoreCase,
  startInvestigation,
  type SimState,
} from '@/engine';
import type { CaseDefinition } from '@/engine/types';

function play(def: CaseDefinition, actionIds: readonly string[]): SimState {
  let state = startInvestigation(createSimulation(def)).state;
  for (const actionId of actionIds) {
    const result = applyAction(state, def, actionId);
    expect(result.error, `action ${actionId}`).toBeUndefined();
    state = result.state;
  }
  return state;
}

describe('case registry', () => {
  it('contains at least one valid case and every definition passes validation', () => {
    expect(listCases().length).toBeGreaterThan(0);
    for (const def of caseRegistry) {
      expect(def.id).toBeTruthy();
      expect(def.evidence.some((evidence) => evidence.required)).toBe(true);
    }
  });

  it('looks cases up by id and rejects unknown ids', () => {
    expect(getCase('db-pool-exhaustion')?.title.ja).toBe('接続プールの枯渇');
    expect(getCase('no-such-case')).toBeUndefined();
  });

  it('marks every case without sources as fictional', () => {
    for (const def of caseRegistry) {
      if (def.sources.length === 0) {
        expect(def.sourceType, def.id).toBe('fictional');
      }
    }
  });
});

describe('db-pool-exhaustion', () => {
  const def = getCase('db-pool-exhaustion');

  it('resolves on the intended path with a passing score', () => {
    if (!def) throw new Error('case missing');
    let state = play(def, [
      'read-app-logs',
      'inspect-pool',
      'inspect-batch',
      'raise-pool',
      'stop-batch',
    ]);
    state = diagnose(state, def, 'connection-leak').state;
    state = advanceTime(state, def, 10).state;

    expect(state.phase).toBe('resolved');
    expect(state.discoveredEvidence).toEqual(
      expect.arrayContaining(['ev-pool-warnings', 'ev-connection-trend', 'ev-batch-config']),
    );
    expect(state.completedObjectives).toEqual(expect.arrayContaining(['obj-diagnose', 'obj-recover']));

    const score = scoreCase(state, def);
    expect(score.passed).toBe(true);
    expect(score.total).toBeGreaterThanOrEqual(def.scoring.passScore);
    expect(score.diagnosisCorrect).toBe(true);
  });

  it('keeps the case winnable without the optional prevention step', () => {
    if (!def) throw new Error('case missing');
    let state = play(def, ['read-app-logs', 'inspect-pool', 'inspect-batch', 'stop-batch']);
    state = advanceTime(state, def, 10).state;

    expect(state.phase).toBe('resolved');
    expect(state.completedObjectives).not.toContain('obj-prevent');
  });

  it('adds the prevention objective when the alarm action is used', () => {
    if (!def) throw new Error('case missing');
    let state = play(def, [
      'read-app-logs',
      'inspect-pool',
      'inspect-batch',
      'raise-pool',
      'stop-batch',
      'add-pool-alarm',
    ]);
    state = advanceTime(state, def, 10).state;

    expect(state.phase).toBe('resolved');
    expect(state.completedObjectives).toContain('obj-prevent');
  });

  it('locks mitigation until its evidence is collected', () => {
    if (!def) throw new Error('case missing');
    const state = startInvestigation(createSimulation(def)).state;
    const result = applyAction(state, def, 'stop-batch');

    expect(result.error).toBe('locked');
    expect(result.state.virtualTime).toBe(0);
  });

  it('makes the risky restart backfire with a retry storm', () => {
    if (!def) throw new Error('case missing');
    let state = play(def, ['restart-api']);
    state = advanceTime(state, def, 20).state;

    expect(activeFaults(state, def).map((fault) => fault.id)).toContain('retry-storm');
    expect(state.phase).not.toBe('resolved');
  });

  it('rejects a wrong diagnosis in the score', () => {
    if (!def) throw new Error('case missing');
    let state = play(def, ['read-app-logs', 'inspect-pool', 'inspect-batch', 'stop-batch']);
    state = diagnose(state, def, 'retry-storm').state;
    state = advanceTime(state, def, 10).state;

    expect(state.phase).toBe('resolved');
    expect(scoreCase(state, def).diagnosisCorrect).toBe(false);
  });
});
