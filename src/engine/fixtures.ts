import type { CaseDefinition } from './types';
import {
  advanceTime,
  applyAction,
  createSimulation,
  diagnose,
  startInvestigation,
  type SimEvent,
  type SimState,
} from './simulation';
import { scoreCase, type ScoreResult } from './scoring';

/**
 * A scripted play-through of a case. Every case ships three: the intended
 * solution, an alternative solution, and a plausible mistake. CI runs them to
 * prove the case is solvable and that the scoring boundaries hold.
 */
export interface CaseFixture {
  name: string;
  diagnosis: string;
  actions: string[];
  /** Seconds to wait after the actions, e.g. for a recovery hold to elapse. */
  finalWaitSeconds?: number;
  expect: {
    outcome: 'resolved' | 'failed';
    /** Minimum score, when the fixture should pass. */
    minScore?: number;
    /** Maximum score, when the fixture should stay below the bar. */
    maxScore?: number;
  };
}

export interface FixtureResult {
  state: SimState;
  score: ScoreResult;
  events: SimEvent[];
}

export function runFixture(def: CaseDefinition, fixture: CaseFixture): FixtureResult {
  let state = createSimulation(def);
  const events: SimEvent[] = [];

  const started = startInvestigation(state);
  state = started.state;
  events.push(...started.events);

  const diagnosed = diagnose(state, def, fixture.diagnosis);
  if (diagnosed.error) {
    throw new Error(`fixture "${fixture.name}" could not diagnose (${diagnosed.error})`);
  }
  state = diagnosed.state;
  events.push(...diagnosed.events);

  for (const actionId of fixture.actions) {
    if (state.phase === 'resolved' || state.phase === 'failed') break;
    const result = applyAction(state, def, actionId);
    if (result.error) {
      throw new Error(
        `fixture "${fixture.name}" could not apply "${actionId}" (${result.error}) at ${state.virtualTime}s`,
      );
    }
    state = result.state;
    events.push(...result.events);
  }

  if (fixture.finalWaitSeconds && state.phase !== 'resolved' && state.phase !== 'failed') {
    const waited = advanceTime(state, def, fixture.finalWaitSeconds);
    state = waited.state;
    events.push(...waited.events);
  }

  return { state, score: scoreCase(state, def), events };
}
